// Fetch attached photos on demand and release temporary image URLs when the report closes.
import { useEffect, useState } from 'react';
import { listPhotos, photoBlobUrl, type InspectionPhoto } from './photoApi';
import { inspectionPreviewEnabled } from './inspectionPreview';

export default function InspectionPhotoGallery({ inspectionId }: { inspectionId: string }) {
  const [requested, setRequested] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [photos, setPhotos] = useState<{ photo: InspectionPhoto; url: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!requested) return;
    let active = true;
    const urls: string[] = [];
    setLoading(true); setError(''); setPhotos([]);
    async function load() {
      try {
        const records = await listPhotos(inspectionId);
        const loaded = await Promise.all(records.map(async (photo) => {
          let url = '';
          try { url = await photoBlobUrl(inspectionId, photo.id); }
          catch { /* Show the attachment name even when its image is unavailable. */ }
          if (url) { if (active) urls.push(url); else URL.revokeObjectURL(url); }
          return { photo, url };
        }));
        if (active) setPhotos(loaded);
      } catch (cause) { if (active) setError(cause instanceof Error ? cause.message : 'Could not load photos.'); }
      finally { if (active) setLoading(false); }
    }
    void load();
    return () => { active = false; urls.forEach(URL.revokeObjectURL); };
  }, [inspectionId, requested, attempt]);
  return <section className="report-photos">
    <h3>Attached photos</h3>
    {inspectionPreviewEnabled && <p>Demo attachments are labeled illustrations, not field photographs.</p>}
    {!requested && <button type="button" onClick={() => setRequested(true)}>Load attached photos</button>}
    {loading && <p role="status">Loading photos…</p>}
    {error && <p role="alert">{error}</p>}
    {requested && !loading && !error && !photos.length && <p>No photos attached.</p>}
    <div className="report-photo-grid">{photos.map(({ photo, url }) => <figure key={photo.id}>
      {url ? <a href={url} target="_blank" rel="noopener noreferrer"><img src={url} alt={photo.name} /></a>
        : <p>Image unavailable. Retry to load this attachment.</p>}
      <figcaption>{photo.name}<br /><small>{Math.ceil(photo.size / 1024)} KB · {new Date(photo.createdAt).toLocaleDateString()}</small></figcaption>
    </figure>)}</div>
    {requested && !loading && (error || photos.some((item) => !item.url)) && <button type="button" onClick={() => setAttempt((value) => value + 1)}>Retry photos</button>}
  </section>;
}
