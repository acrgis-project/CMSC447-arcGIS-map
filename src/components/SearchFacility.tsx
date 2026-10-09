//This panel shows the search bar and search results
import { useState } from "react";

//TODO The search bar is currently on the left sidebar. I'd like to to be below the map horizontally

type Props = {
  searchFacility: () => void;
};

export default function SearchFacility({ searchFacility }: Props){
    return (
        <section className="panel search-panel">
            <p className="eyebrow">Search</p>
            <input placeholder="BMP Name" id="search-field"/>
            <button type="button" className="text-button" onClick={() => searchFacility()}>
                Search
            </button>
        </section>
    )

}
