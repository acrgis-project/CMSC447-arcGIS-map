// ArcGIS draws the map inside this element.
import type { Ref } from "react";

type Props = { mapRef: Ref<HTMLDivElement> };

export default function MapCanvas({ mapRef }: Props) {
  return (
    <section className="map-panel" aria-label="Campus stormwater map">
      <div ref={mapRef} className="map-view" />
    </section>
  );
}
