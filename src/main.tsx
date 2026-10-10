// This file starts the React app and loads its styles.
import React from "react";
import ReactDOM from "react-dom/client";
import "@arcgis/core/assets/esri/themes/light/main.css";
import "./styles.css";
import App from "./App";

// ArcGIS checks the exact redirect address. Keep local sign-in on the registered URL.
if (window.location.hostname === "127.0.0.1" && window.location.port === "5173") {
  const localUrl = new URL(window.location.href);
  localUrl.hostname = "localhost";
  window.location.replace(localUrl.href);
} else {
  ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}
