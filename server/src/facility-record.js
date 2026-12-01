// Only expose business fields from the published BMP schema. GIS IDs and geometry are read-only.
import { createHash } from 'node:crypto';
import { HttpError } from './errors.js';

const normalize = value => String(value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

export function describeFacility(found, config) {
  const { record, metadata, attributes } = found;
  const fields = metadata.fields || [];
  const matches = (field, names) => names.some(name =>
    normalize(name) === normalize(field.name) || normalize(name) === normalize(field.alias || field.name));
  const status = fields.find(f => matches(f, config.statusField ? [config.statusField] : ['Facility Status', 'BMP Status', 'Status']));
  const linkNames = (config.documentFields || '').split(',').map(name => name.trim()).filter(Boolean);
  const links = fields.filter(f => linkNames.length ? matches(f, linkNames)
    : [f.name, f.alias].some(name => /^(?:(?:document|doc|plan|asbuilt|maintenance|inspection|box)(?:url|link)|url|hyperlink)\d*$/.test(normalize(name))));
  const choices = new Map([[found.name, 'Facility name'], [found.tag, 'Asset tag'], [found.swm, 'SWM number']]);
  const protectedNames = new Set([found.id, metadata.objectIdField, metadata.globalIdField,
    metadata.typeIdField, ...Object.values(metadata.editFieldsInfo || {})]);
  const subtype = metadata.types?.find(t => t.id === attributes[metadata.typeIdField]);
  const updatable = metadata.capabilities?.split(',').some(c => c.trim().toLowerCase() === 'update')
    && Number.isSafeInteger(attributes[metadata.objectIdField]);
  const visible = [];
  for (const f of fields) {
    if (protectedNames.has(f.name)) continue;
    const link = links.includes(f);
    const label = choices.get(f.name) || (f === status ? 'Facility status' : link ? f.alias || f.name : '');
    if (!label) continue;
    const override = subtype?.domains?.[f.name];
    const domain = override && override.type !== 'inherited' ? override : f.domain;
    const options = domain?.codedValues?.map(v => ({ value: String(v.code), label: v.name }));
    const string = f.type === 'esriFieldTypeString';
    const supported = string || (options && ['esriFieldTypeInteger', 'esriFieldTypeSmallInteger'].includes(f.type));
    visible.push({ key: f.name, label, kind: link ? 'link' : f === status ? 'status' : 'text',
      value: attributes[f.name] == null ? '' : String(attributes[f.name]),
      editable: Boolean(updatable && f.editable === true && supported && (!domain || options) && (!link || string)),
      required: f.nullable === false || f.name === found.name, numeric: !string,
      maxLength: f.length || null, options: options || null });
  }
  const revision = createHash('sha256').update(JSON.stringify([record.source, record.globalId,
    attributes[metadata.objectIdField], record.snapshot.bmpId, visible])).digest('hex');
  return { facility: record.snapshot, fields: visible, revision };
}

export function changedAttributes(record, edit) {
  if (typeof edit?.revision !== 'string' || !edit.changes || Array.isArray(edit.changes)
      || typeof edit.changes !== 'object' || !Object.keys(edit.changes).length) {
    throw new HttpError(400, 'Choose at least one field to update.');
  }
  if (edit.revision !== record.revision) throw new HttpError(409, 'The facility changed. Reload the record before saving.');
  const result = Object.create(null);
  for (const [key, input] of Object.entries(edit.changes)) {
    const field = record.fields.find(f => f.key === key);
    if (!field?.editable) throw new HttpError(403, 'This facility field is read-only.');
    if (typeof input !== 'string') throw new HttpError(400, 'Enter a valid field value.');
    const value = input.trim();
    if ((!value && field.required) || (field.maxLength && value.length > field.maxLength)
        || (value && field.options && !field.options.some(v => v.value === value))) {
      throw new HttpError(400, 'Check the value for ' + field.label + '.');
    }
    if (value && field.kind === 'link') {
      let url;
      try { url = new URL(value); } catch { /* Show the same field error for malformed URLs. */ }
      if (!url || !['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
        throw new HttpError(400, 'Enter an HTTP or HTTPS document link without embedded credentials.');
      }
    }
    result[key] = value ? (field.numeric ? Number(value) : value) : null;
  }
  return result;
}
