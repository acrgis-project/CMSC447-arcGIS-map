// The search bar owns its text. The hook handles the GIS query and map selection.
import { useRef, useState, type FormEvent } from "react";
import type { FacilitySearchResult } from "../gis/search";
import SearchResults from "./SearchResults";

type Props = {
  results: FacilitySearchResult[];
  searching: boolean;
  hasSearched: boolean;
  error: string | null;
  assetTagAvailable: boolean;
  selectedType: string;
  disabled: boolean;
  onSearch: (text: string) => void;
  onClear: () => void;
  onSelect: (result: FacilitySearchResult) => void;
};

export default function FacilitySearch({
  results, searching, hasSearched, error, assetTagAvailable, selectedType,
  disabled, onSearch, onClear, onSelect,
}: Props) {
  const [text, setText] = useState("");
  const [resultsOpen, setResultsOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const showResults = resultsOpen && (searching || hasSearched || Boolean(error));

  // Keep the map visible after searching on a phone or tablet.
  function finishInput() {
    if (window.matchMedia("(max-width: 1180px), (hover: none) and (pointer: coarse)").matches) {
      input.current?.blur();
    } else {
      input.current?.focus();
    }
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || !text.trim()) return;
    setResultsOpen(true);
    onSearch(text);
    finishInput();
  }

  // Clear old matches as the text changes so the list matches the last search.
  function changeText(value: string) {
    setText(value);
    onClear();
    setResultsOpen(false);
  }

  return (
    <div className="facility-search" onKeyDown={(event) => {
      if (event.key === "Escape") {
        input.current?.focus();
        setResultsOpen(false);
      }
    }}>
      <form role="search" aria-label="Stormwater facilities" onSubmit={submitSearch}>
        <label className="control-label" htmlFor="facility-search">Search facilities</label>
        <div className="search-bar">
          <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" />
          </svg>
          <input
            ref={input}
            id="facility-search"
            type="search"
            value={text}
            onChange={(event) => changeText(event.target.value)}
            onFocus={() => setResultsOpen(true)}
            placeholder={assetTagAvailable ? "Search by BMP ID or asset tag" : "Search by BMP ID"}
            aria-describedby="search-hint"
            autoComplete="off"
            disabled={disabled}
          />
          {text && (
            <button type="button" className="clear-search" aria-label="Clear search" onClick={() => {
              changeText("");
              input.current?.focus();
            }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
            </button>
          )}
          <button className="search-submit" type="submit" disabled={disabled || searching || !text.trim()}>
            {searching ? "Searching…" : "Search"}
          </button>
        </div>
      </form>
      <p id="search-hint" className="control-hint">
        {disabled ? "Connect to ArcGIS to search facilities." : selectedType
          ? `Searching ${selectedType} facilities only.`
          : "Search all facility types. Try UMBC98BMP0005."}
      </p>
      {showResults && (
        <SearchResults
          results={results}
          searching={searching}
          error={error}
          onClose={() => { finishInput(); setResultsOpen(false); }}
          onSelect={(result) => { onSelect(result); finishInput(); setResultsOpen(false); }}
        />
      )}
      {!showResults && error && <p className="control-hint error-message" role="alert">{error}</p>}
    </div>
  );
}
