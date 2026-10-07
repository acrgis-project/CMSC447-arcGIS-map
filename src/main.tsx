// This file starts the React app and loads its styles.
import React from "react";
import ReactDOM from "react-dom/client";
import "@arcgis/core/assets/esri/themes/light/main.css";
import "./styles.css";
import App from "./App";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
