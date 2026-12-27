import { mountLiveMatter } from "./live-matter.mjs";

const scene = document.querySelector("#scene");
const chamber = document.querySelector("#chamber");
const toggle = document.querySelector("#motion-toggle");
const status = document.querySelector("#status");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let instance;
let paused = reduced.matches;

function stop(reason = "STILL FRAME") {
  instance?.dispose();
  instance = undefined;
  status.textContent = reason;
  toggle.textContent = "Enable motion";
  toggle.setAttribute("aria-pressed", "true");
}

function start() {
  if (instance) return;
  try {
    instance = mountLiveMatter(scene, chamber, () => {
      // The module disposes itself on context loss.
      instance = undefined;
      status.textContent = "WEBGL UNAVAILABLE";
      toggle.textContent = "Retry motion";
      toggle.setAttribute("aria-pressed", "true");
      paused = true;
    });
  } catch {
    instance = undefined;
  }
  if (!instance) {
    stop("WEBGL UNAVAILABLE");
    paused = true;
    return;
  }
  status.textContent = "LIVE / WEBGL";
  toggle.textContent = "Pause motion";
  toggle.setAttribute("aria-pressed", "false");
}

function applyPreference() {
  paused = reduced.matches;
  if (paused) stop("REDUCED MOTION");
  else start();
}
reduced.addEventListener("change", applyPreference);
toggle.addEventListener("click", () => {
  paused = !paused;
  paused ? stop() : start();
});
chamber.addEventListener("pointerdown", (event) => {
  if (event.pointerType === "touch") chamber.dataset.touch = "true";
});
window.addEventListener("pagehide", (event) => {
  if (!event.persisted) instance?.dispose();
});
applyPreference();
