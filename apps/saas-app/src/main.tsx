import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./app/App";
import "./styles/index.css";
import { AuthBootstrap } from "./auth/AuthBootstrap";

const root = document.getElementById("root");

if (!root) {
  throw new Error("SaaS App root element was not found.");
}

createRoot(root).render(
  <StrictMode>
    <AuthBootstrap>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </AuthBootstrap>
  </StrictMode>
);
