import { useEffect, useRef, useState } from 'react';
import { listPhotos, photoBlobUrl, uploadPhoto, type InspectionPhoto } from './photoApi';
import './photos.css';

type Preview = { photo: InspectionPhoto; url: string };
const allowed = new Set(['image/jpeg', 'image/png', 'image/webp']);

export default function PhotoUploader({ inspectionId, onUploadBusyChange, onPendingPhotosChange, disabled, readOnly = false }: {
  inspectionId: string; onUploadBusyChange: (busy: boolean) => void;
  onPendingPhotosChange: (count: number) => void; disabled: boolean; readOnly?: boolean;
}) {
  const [photos, setPhotos] = useState<Preview[]>([]);
  const [selected, setSelected] = useState<File[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const urls = useRef<string[]>([]);
  const pending = useRef(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const records = await listPhotos(inspectionId);
        const loaded: Preview[] = [];
        for (const photo of records) {
          try { loaded.push({ photo, url: await photoBlobUrl(inspectionId, photo.id) }); }
          catch { /* Keep the reference visible if an image file cannot be read. */
            loaded.push({ photo, url: '' }); }
        }
        if (active) {
          urls.current.push(...loaded.map((item) => item.url).filter(Boolean));
          setPhotos(loaded);
        } else loaded.forEach((item) => item.url && URL.revokeObjectURL(item.url));
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'Could not load inspection photos.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; urls.current.forEach(URL.revokeObjectURL); urls.current = []; };
  }, [inspectionId]);

  async function upload() {
    if (pending.current || loading || !selected.length) return;
    pending.current = true;
    setBusy(true);
    onUploadBusyChange(true);
    setError('');
    setStatus('');
    let uploaded = 0;
    try {
      for (const file of selected) {
        const photo = await uploadPhoto(inspectionId, file);
        const url = await photoBlobUrl(inspectionId, photo.id).catch(() => '');
        if (url) urls.current.push(url);
        setPhotos((current) => [...current, { photo, url }]);
        uploaded++;
      }
      setSelected([]);
      onPendingPhotosChange(0);
      if (input.current) input.current.value = '';
      setStatus(`${uploaded} photo${uploaded === 1 ? '' : 's'} uploaded to this inspection.`);
    } catch (cause) {
      setSelected((current) => current.slice(uploaded));
      onPendingPhotosChange(selected.length - uploaded);
      setError(cause instanceof Error ? cause.message : 'Photo upload failed.');
      if (uploaded) setStatus(`${uploaded} photo${uploaded === 1 ? '' : 's'} uploaded. Remaining selections can be retried.`);
    } finally { pending.current = false; setBusy(false); onUploadBusyChange(false); }
  }

  return <section className="inspection-photos" aria-labelledby="inspection-photos-heading">
    <h3 id="inspection-photos-heading">Inspection photos</h3>
    {!readOnly && <>
    <p className="inspection-note">Add up to 20 JPEG, PNG, or WebP photos (10 MB each). Photos save to this inspection when uploaded.</p>
    <label htmlFor="inspection-photo-input">Choose photos
      <input ref={input} id="inspection-photo-input" type="file" accept="image/jpeg,image/png,image/webp" multiple
        disabled={busy || loading || disabled || photos.length >= 20} onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          const valid = files.every((file) => allowed.has(file.type) && file.size <= 10 * 1024 * 1024)
            && files.length + photos.length <= 20;
          setError(files.some((file) => !allowed.has(file.type) || file.size > 10 * 1024 * 1024)
            ? 'Choose JPEG, PNG, or WebP photos no larger than 10 MB each.'
            : files.length + photos.length > 20 ? 'An inspection can have up to 20 photos.' : '');
          setSelected(valid ? files : []);
          onPendingPhotosChange(valid ? files.length : 0);
          if (!valid) event.target.value = '';
        }} />
    </label>
    {selected.length > 0 && <p className="inspection-note">{selected.length} selected: {selected.map((file) => file.name).join(', ')}</p>}
    <button type="button" disabled={busy || loading || disabled || !selected.length} onClick={() => void upload()}>
      {busy ? 'Uploading...' : `Upload ${selected.length || ''} photo${selected.length === 1 ? '' : 's'}`}
    </button>
    {selected.length > 0 && <button type="button" disabled={busy || disabled} onClick={() => {
      setSelected([]); onPendingPhotosChange(0); if (input.current) input.current.value = '';
    }}>Clear selection</button>}
    </>}
    {error && <p role="alert">{error}</p>}
    {status && <p role="status">{status}</p>}
    {loading && <p role="status">Loading inspection photos...</p>}
    {!loading && photos.length === 0 && <p className="inspection-note">No photos attached.</p>}
    <div className="inspection-photo-grid" aria-label="Uploaded photos">
      {photos.map(({ photo, url }) => <figure key={photo.id}>
        {url ? <img src={url} alt={`Inspection photo: ${photo.name}`} /> : <div className="inspection-photo-unavailable">Preview unavailable</div>}
        <figcaption>{photo.name}<small>{new Date(photo.createdAt).toLocaleString()} · {Math.ceil(photo.size / 1024)} KB</small></figcaption>
      </figure>)}
    </div>
  </section>;
}
