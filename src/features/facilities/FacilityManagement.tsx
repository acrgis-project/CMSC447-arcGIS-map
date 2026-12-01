// Browse the campus layer here, even when the map has no selected facility.
import { useEffect, useState } from 'react';
import { hasFacilityId, type Facility } from '../../gis/facilities';
import { facilityDataUrl } from '../../gis/layers';
import { loadFacilityList, type FacilityOption } from './facilityApi';
import FacilityRecordPanel from './FacilityRecordPanel';

type Props = { facility: Facility | null; onMap: () => void; onSaved?: (updated: Facility) => void };

export default function FacilityManagement({ facility, onMap, onSaved }: Props) {
  const [selected, setSelected] = useState(facility && hasFacilityId(facility) ? facility.bmpId : '');
  const [list, setList] = useState<FacilityOption[] | null>(null);
  const [error, setError] = useState('');
  const [itemUrl, setItemUrl] = useState('');
  const [linkError, setLinkError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    setLinkError(false);
    loadFacilityList(controller.signal).then(rows => {
      if (!controller.signal.aborted) setList(rows);
    }).catch(cause => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Could not load facilities.');
    });
    facilityDataUrl(controller.signal).then(url => {
      if (!controller.signal.aborted) setItemUrl(url);
    }).catch(() => { if (!controller.signal.aborted) setLinkError(true); });
    return () => controller.abort();
  }, [attempt]);

  function saved(updated: Facility) {
    setList(rows => rows?.map(row => row.bmpId === updated.bmpId ? updated : row) ?? null);
    onSaved?.(updated);
  }
  return <>
    {error && <p role="alert">{error}</p>}
    {!list && !error && <p role="status">Loading facilities from ArcGIS…</p>}
    {list && (list.length ? <label className="facility-picker">Choose a facility
      <select value={selected} onChange={event => setSelected(event.target.value)}>
        <option value="">Select a BMP ID or name</option>
        {selected && !list.some(row => row.bmpId === selected) && <option value={selected}>{selected}</option>}
        {list.map((row, index) => <option key={index} value={row.bmpId}>{row.bmpId}{row.bmpName && ' · ' + row.bmpName}</option>)}
      </select>
    </label> : <p>No facilities with a BMP ID were found in this layer.</p>)}
    {!onSaved && <p>Your current session has read-only facility access.</p>}
    {selected && <FacilityRecordPanel key={selected} bmpId={selected} onSaved={onSaved ? saved : undefined} />}
    <p><button type="button" className="text-button" onClick={onMap}>Open facility map</button></p>
    {itemUrl && <a href={itemUrl} target="_blank" rel="noreferrer">Open facility data in ArcGIS ↗</a>}
    {linkError && <p>The ArcGIS item link is unavailable.</p>}
    {(error || linkError) && <button type="button" onClick={() => setAttempt(n => n + 1)}>Retry loading</button>}
  </>;
}
