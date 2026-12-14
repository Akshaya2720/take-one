import { Entrance } from "./Entrance";
import "@fontsource-variable/manrope";
import "@fontsource/dm-serif-display/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import { createRoot } from "react-dom/client";
import { MotionConfig } from "motion/react";
import App from "./App";
import "./style.css";
window.addEventListener("hashchange", () => location.reload());
createRoot(document.getElementById("root")!).render(
  <MotionConfig reducedMotion="user">
    <Entrance>
      <App />
    </Entrance>
  </MotionConfig>,
);
