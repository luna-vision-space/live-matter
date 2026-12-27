import { mountLiveMatter } from "./live-matter.mjs";

const scene = document.querySelector("#scene");
const chamber = document.querySelector("#chamber");
const preview = document.querySelector(".preview");
const toggle = document.querySelector("#motion-toggle");
const status = document.querySelector("#status");
const line = document.querySelector(".code-line");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let matter;

function setState(label, action) {
  status.textContent = label;
  toggle.textContent = action;
}

function stop(reason = "Still frame") {
  matter?.dispose();
  matter = undefined;
  setState(reason, "Enable motion");
}

function start() {
  if (matter) return;
  try {
    matter = mountLiveMatter(scene, chamber, () => {
      matter = undefined;
      setState("WebGL unavailable", "Retry motion");
    });
  } catch {
    matter = undefined;
  }
  if (!matter) {
    setState("WebGL unavailable", "Retry motion");
    return;
  }
  setState("Live / WebGL", "Pause motion");
}

function applyPreference() {
  if (reduced.matches) stop("Reduced motion");
  else start();
}

function revealCode() {
  if (!reduced.matches) preview.dataset.reveal = "true";
}
line.addEventListener("animationend", () => {
  delete preview.dataset.reveal;
});
reduced.addEventListener("change", applyPreference);
toggle.addEventListener("click", () => {
  if (matter) stop();
  else start();
});
chamber.addEventListener("pointerenter", revealCode);
chamber.addEventListener("pointerdown", (event) => {
  if (event.pointerType === "touch") revealCode();
});
window.addEventListener("pagehide", (event) => {
  if (!event.persisted) matter?.dispose();
});
toggle.disabled = false;
applyPreference();
