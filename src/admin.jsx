import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AdminApp } from "./admin/AdminApp";
import { startBootMotion } from "./lib/boot-motion";
import "./styles.css";

const container = document.getElementById("admin-root");
startBootMotion(container);

createRoot(container).render(
  <StrictMode>
    <AdminApp />
  </StrictMode>
);
