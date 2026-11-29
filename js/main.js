import { dom, state } from "./state.js";
import { initialize } from "./xGeneral/b_helpers.js";
import { initRegionMap } from "./xGeneral/a_regionMap.js";

import { fitMapFrame } from "./xGeneral/c_stageMap.js";
import {
  enterStage1Phase,
  enterStage1Route1Phase,
  enterStage1CutscenePhase,
  enterStage2Phase,
  enterStage3Phase,
  enterStage4Phase,
  enterStage4GameplayPhase,
  enterStage4OutroPhase,
  enterStage5Phase,
  enterStage6Phase,
  enterStage7Phase,
  enterStage7CutscenePhase,
  enterStage8Phase,
  enterStage9Phase,
  enterStage10Phase

} from "./xGeneral/e_enters.js";

// --- Phase Registry (dùng chung cho nút & nav bar sau này) ---
export const phaseHandlers = {
  "stage1": enterStage1Phase,
  "stage1-cutscene": enterStage1CutscenePhase,
  "stage2": enterStage2Phase,
  "stage3-trans": enterStage3Phase,
  "stage4": enterStage4Phase
};

// --- Input Events ---
document.addEventListener("keydown", (e) => {
  const key = e.key.toLowerCase();
  if (["w", "a", "s", "d"].includes(key)) {
    e.preventDefault();
    state.keys[key] = true;
  }
  if (e.key === "Shift") state.keys.shift = true;
});
document.addEventListener("keyup", (e) => {
  state.keys[e.key.toLowerCase()] = false;
});
window.addEventListener("blur", () => {
  Object.keys(state.keys).forEach((k) => { state.keys[k] = false; });
});
window.addEventListener("resize", () => {
  if (state.gamePhase === "stage4") {
    fitMapFrame(16);
  }
});
const debugToggle = document.getElementById("debug-toggle");
const debugPanel = document.getElementById("debug-button");

if (debugToggle && debugPanel) {
  debugToggle.addEventListener("click", () => {
    const isCollapsed = debugPanel.classList.toggle("is-collapsed");
    debugToggle.setAttribute("aria-expanded", String(!isCollapsed));
  });
}
function showTextbox() {

}
// --- Button & Phase Events ---
document.getElementById("Route1")?.addEventListener("click", enterStage1Route1Phase);
document.getElementById("Route2")?.addEventListener("click", enterStage1CutscenePhase);
document.getElementById("Textbox2")?.addEventListener("click", enterStage2Phase);
document.getElementById("Textbox4")?.addEventListener("click", enterStage1CutscenePhase);
dom.tbBtn?.addEventListener("click", enterStage2Phase);
document.getElementById("a1")?.addEventListener("click", enterStage1Phase);
document.getElementById("a2")?.addEventListener("click", enterStage2Phase);
document.getElementById("a3")?.addEventListener("click", enterStage3Phase);
document.getElementById("a4")?.addEventListener("click", enterStage4Phase);
document.getElementById("a4out")?.addEventListener("click", enterStage4OutroPhase);
document.getElementById("a5")?.addEventListener("click", enterStage5Phase);
document.getElementById("a4game")?.addEventListener("click", enterStage4GameplayPhase);
document.getElementById("a6")?.addEventListener("click", enterStage6Phase);
document.getElementById("a7")?.addEventListener("click", enterStage7Phase);
document.getElementById("a7cut")?.addEventListener("click", enterStage7CutscenePhase);
document.getElementById("a8")?.addEventListener("click", enterStage8Phase);
document.getElementById("a9")?.addEventListener("click", enterStage9Phase);
document.getElementById("a10")?.addEventListener("click", enterStage10Phase);

const BG_PRELOAD_SOURCES = [
  new URL("../img/background.jpg", import.meta.url).href,
  new URL("../img/Home.png", import.meta.url).href,
  new URL("../img/Bếp.png", import.meta.url).href
];

function preloadLargeBackgrounds(sources = BG_PRELOAD_SOURCES) {
  sources.forEach((src) => {
    const img = new Image();
    img.decoding = "async";
    img.src = src;

    if (typeof img.decode === "function") {
      img.decode().catch(() => {
        // Bỏ qua nếu ảnh chưa tải xong hoặc lỗi mạng
      });
    }
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => preloadLargeBackgrounds(), {
    once: true
  });
} else {
  preloadLargeBackgrounds();
}

// --- Bootstrap ---
initRegionMap(enterStage3Phase);
initialize();
enterStage1Phase();