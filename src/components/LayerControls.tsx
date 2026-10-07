// This panel lets people show or hide each map layer.
import type { CSSProperties } from "react";
import type { MapLayerItem } from "../gis/layers";

// The parent owns the map layers and passes visibility changes back here.
type Props = {
  layers: MapLayerItem[];
  onToggle: (id: number, visible: boolean) => void;
  onToggleAll: (visible: boolean) => void;
};

// Render the layer list with both individual and all-layer controls.
export default function LayerControls({ layers, onToggle, onToggleAll }: Props) {
  return (
    <section className="panel layer-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Map layers</p>
          <h2>Show and hide layers</h2>
        </div>
        <span className="layer-count">{layers.length}</span>
      </div>
      <div className="layer-actions">
        <button type="button" className="text-button" onClick={() => onToggleAll(true)}>
          Show all
        </button>
        <button type="button" className="text-button" onClick={() => onToggleAll(false)}>
          Hide all
        </button>
      </div>
      <div className="layer-list">
        {layers.map((item) => (
          <label className="layer-option" key={item.id}>
            <input
              type="checkbox"
              checked={item.layer.visible}
              onChange={(event) => onToggle(item.id, event.target.checked)}
            />
            <span
              className={`layer-swatch layer-swatch--${item.shape}`}
              style={{ "--swatch-color": item.color } as CSSProperties}
              aria-hidden="true"
            />
            <span>{item.label}</span>
          </label>
        ))}
      </div>
    </section>
  );
}
