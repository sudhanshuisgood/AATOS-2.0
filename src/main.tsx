import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// @ts-ignore: CSS side-effect imports are handled by Vite
import "./index.css";
import App from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
