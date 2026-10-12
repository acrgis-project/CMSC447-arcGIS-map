// Results stay next to the search bar. Picking one sends it back to the map hook.
import type { FacilitySearchResult } from "../gis/search";

type Props = {
  results: FacilitySearchResult[];
  searching: boolean;
  error: string | null;
  onClose: () => void;
  onSelect: (result: FacilitySearchResult) => void;
};

export default function SearchResults({ results, searching, error, onClose, onSelect }: Props) {
  return (
    <section className="search-results" aria-label="Facility search results" aria-busy={searching}>
      <div className="results-heading">
        <p role="status">{searching ? "Searching facilities…" : `${results.length} ${results.length === 1 ? "facility" : "facilities"} found`}</p>
        <button type="button" className="text-button" onClick={onClose}>Close results</button>
      </div>
      {error ? <p className="results-message error-message" role="alert">{error}</p> : !searching && (
        results.length ? (
          <ul>
            {results.map((result) => (
              <li key={result.objectId}>
                <button type="button" onClick={() => onSelect(result)}>
                  <span className="result-marker" aria-hidden="true">↗</span>
                  <span className="result-text">
                    <strong>{result.bmpName || "Unnamed BMP"}</strong>
                    <span>{result.bmpId || "BMP ID unavailable"}{result.assetTag && ` · ${result.assetTag}`}</span>
                  </span>
                  <span className="result-action">View on map</span>
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="results-message">No matches. Try part of the BMP ID or choose all facility types.</p>
      )}
    </section>
  );
}
