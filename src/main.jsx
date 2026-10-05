import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HomeApp } from "./home/HomeApp";
import { startBootMotion } from "./lib/boot-motion";
import "./home.css";

const container = document.getElementById("root");
startBootMotion(container);

createRoot(container).render(
  <StrictMode>
    <HomeApp />
  </StrictMode>
);
