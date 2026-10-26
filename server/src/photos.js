import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import express, { Router } from 'express';
import { HttpError } from './errors.js';

const imageTypes = new Map([
  ['image/jpeg', 'jpg'], ['image/png', 'png'], ['image/webp', 'webp'],
]);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validImage(bytes, type) {
  if (type === 'image/jpeg') return bytes.length >= 3 && bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
  if (type === 'image/png') return bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  return type === 'image/webp' && bytes.length >= 12 && bytes.toString('ascii', 0, 4) === 'RIFF'
    && bytes.toString('ascii', 8, 12) === 'WEBP';
}

function photo(row) {
  return { id: row.id, inspectionId: row.inspection_id, name: row.original_name,
    contentType: row.content_type, size: row.byte_size, createdAt: row.created_at };
}

export function photoRoutes(pool, storageDir) {
  const router = Router({ mergeParams: true });
  router.use(async (req, res, next) => {
    if (!uuid.test(req.params.id)) throw new HttpError(400, 'Invalid inspection ID.');
    const result = await pool.query(`SELECT id, status FROM inspections
      WHERE id=$1 AND inspector_org_id=$2 AND inspector_username=$3`,
    [req.params.id, req.inspector.orgId, req.inspector.username]);
    if (!result.rowCount) throw new HttpError(404, 'Inspection not found.');
    req.inspectionStatus = result.rows[0].status;
    next();
  });

  router.get('/', async (req, res) => {
    const result = await pool.query(`SELECT * FROM inspection_photos WHERE inspection_id=$1
      ORDER BY created_at, id`, [req.params.id]);
    res.json({ photos: result.rows.map(photo) });
  });

  router.post('/', express.raw({ type: [...imageTypes.keys()], limit: '10mb' }), async (req, res) => {
    if (req.inspectionStatus !== 'draft') throw new HttpError(409, 'Photos can only be added to a draft inspection.');
    const contentType = req.get('content-type')?.split(';')[0].toLowerCase();
    if (!imageTypes.has(contentType) || !Buffer.isBuffer(req.body) || !req.body.length
      || !validImage(req.body, contentType)) {
      throw new HttpError(400, 'Choose a valid JPEG, PNG, or WebP image.');
    }
    let name;
    try { name = decodeURIComponent(req.get('x-file-name') || 'photo'); }
    catch { throw new HttpError(400, 'Invalid photo file name.'); }
    name = name.replace(/[\\/\x00-\x1f\x7f]/g, '_').trim().slice(0, 200);
    if (!name) name = 'photo';
    const id = randomUUID();
    const key = `${id}.${imageTypes.get(contentType)}`;
    const path = join(storageDir, key);
    await mkdir(storageDir, { recursive: true });
    await writeFile(path, req.body, { flag: 'wx', mode: 0o600 });
    let client;
    let created;
    try {
      client = await pool.connect();
      await client.query('BEGIN');
      const owner = await client.query(`SELECT status FROM inspections WHERE id=$1 AND inspector_org_id=$2
        AND inspector_username=$3 FOR UPDATE`, [req.params.id, req.inspector.orgId, req.inspector.username]);
      if (!owner.rowCount || owner.rows[0].status !== 'draft') throw new HttpError(409, 'This draft is unavailable.');
      const count = await client.query('SELECT count(*)::integer AS total FROM inspection_photos WHERE inspection_id=$1', [req.params.id]);
      if (count.rows[0].total >= 20) throw new HttpError(422, 'This inspection already has 20 photos.');
      const result = await client.query(`INSERT INTO inspection_photos
        (id, inspection_id, storage_key, original_name, content_type, byte_size)
        VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [id, req.params.id, key, name, contentType, req.body.length]);
      await client.query('COMMIT');
      created = photo(result.rows[0]);
    } catch (error) {
      if (client) await client.query('ROLLBACK').catch(() => {});
      await unlink(path).catch(() => {});
      throw error;
    } finally { client?.release(); }
    res.status(201).json({ photo: created });
  });

  router.get('/:photoId', async (req, res) => {
    if (!uuid.test(req.params.photoId)) throw new HttpError(400, 'Invalid photo ID.');
    const result = await pool.query(`SELECT * FROM inspection_photos WHERE id=$1 AND inspection_id=$2`,
      [req.params.photoId, req.params.id]);
    if (!result.rowCount) throw new HttpError(404, 'Photo not found.');
    const row = result.rows[0];
    const bytes = await readFile(join(storageDir, row.storage_key));
    res.set({ 'Content-Type': row.content_type, 'Content-Length': String(bytes.length),
      'Content-Disposition': 'inline', 'X-Content-Type-Options': 'nosniff' });
    res.send(bytes);
  });
  return router;
}
