// Tell ArcGIS how much of the map is covered by the mobile controls.
import type MapView from "@arcgis/core/views/MapView.js";

export function observeMapLayout(view: MapView, controls: HTMLElement, panel: HTMLElement) {
  const container = view.container;
  if (!container) return () => {};

  function updatePadding() {
    const bounds = container!.getBoundingClientRect();
    // The other main tab hides the map. Wait for its real size before updating padding.
    if (!bounds.width || !bounds.height) return;
    const padding = { top: 0, bottom: 0, left: 0, right: 0 };

    if (getComputedStyle(panel).position === "absolute") {
      const panelBounds = panel.getBoundingClientRect();
      const controlsBounds = controls.getBoundingClientRect();
      const sidePanel = panelBounds.width < bounds.width * 0.7
        && panelBounds.left < bounds.left + 40;

      if (sidePanel) {
        padding.left = Math.ceil(Math.max(panelBounds.right, controlsBounds.right) - bounds.left + 12);
      } else {
        padding.top = Math.ceil(controlsBounds.bottom - bounds.top + 8);
        padding.bottom = Math.ceil(bounds.bottom - panelBounds.top + 8);
        // Leave some usable map space when a short viewport or keyboard limits the height.
        padding.bottom = Math.min(padding.bottom, Math.max(0, bounds.height - padding.top - 120));
      }
    }

    const current = view.padding;
    if (current.top !== padding.top || current.bottom !== padding.bottom
      || current.left !== padding.left || current.right !== padding.right) {
      view.padding = padding;
    }
  }

  // Panel expansion and screen rotation both change the area available to the map.
  const observer = new ResizeObserver(updatePadding);
  observer.observe(container);
  observer.observe(controls);
  observer.observe(panel);
  updatePadding();
  return () => observer.disconnect();
}
