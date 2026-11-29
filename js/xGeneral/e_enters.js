// e_enters.js
import { dom, SPRITE_CFG, state } from "../state.js";
import { setScale, updateFacing, initialize, setAnimation, updatePosition } from "./b_helpers.js";
import { regionInfo, getSvgPathCenter, updateRegionPopup } from "./a_regionMap.js";
import {
  initStageMap,
  setCharacterAtTile,
  findNearestWalkableTile,
  buildStageWorld
} from "./c_stageMap.js";
import { PlayStage4Intro, resetStage4IntroState } from "../stage4/stage4_intro.js";
import {
  resetStageGameplayState,
  setStage4GameplayOnComplete,
  PlayStage4Gameplay
} from "../stage4/stage4_gameplay.js";
import {
  stage1Loop,
  stage1CutsceneLoop,
  stage2Loop,
  stage4CutsceneLoop,
  stage4Loop,
  stage4IntroLoop,
  stage5Loop,
  stage6Loop,
  stage7Loop,
  stage7CutsceneLoop,
  stage8Loop,
  stage9Loop
} from "./loops.js";
import { resetStage5Quest, setStage5OnComplete, ensureStage5QuestMark } from "../stages/stage5.js";
import { resetStage6Quest, setStage6OnComplete, ensureStage6LeftTextbox } from "../stages/stage6.js";
import { renderBoxes } from "./d_boxRenderer.js";
import { resetStage7CutsceneState, playStage7Cutscene } from "../stage7/stage7_cutscene.js";
import { PlayStage7, resetStage7State } from "../stage7/stage7_gameplay.js";
import { PlayStage8, resetStage8State } from "../stages/stage8.js";
import { PlayStage9, resetStage9State } from "../stages/stage9.js";

import {
  installStage7Minigames,
  playNemConMinigame,
  playDanhDuMinigame,
  cleanupStage7Minigames
} from "../stage7/stage7_minigames.js";
let activeTransHandle = null;
let transRunId = 0;
export function resetActiveTrans() {
  transRunId += 1;
  activeTransHandle?.close();
  activeTransHandle = null;
}
export function resetAllStageOverlays(nextPhaseName = "") {
  const npcCrowd = document.getElementById("npc-crowd");
  if (npcCrowd && nextPhaseName !== "stage1-cutscene") {
    npcCrowd.innerHTML = "";
  }
  const keepingStage4Quest =
    state.gamePhase === "stage4-intro" &&
    (String(nextPhaseName || "").startsWith("stage4") || nextPhaseName === "stage5");

  if (!keepingStage4Quest) {//"npc-crowd"
    resetStageGameplayState();
  }
  if (state.gamePhase === "stage4-intro") {
    resetStage4IntroState();
  }
  if (state.gamePhase === "stage5" && nextPhaseName !== "stage5") {
    resetStage5Quest();
  }
  if (state.gamePhase === "stage7" && nextPhaseName !== "stage7") {
    cleanupStage7Minigames();
    resetStage7State();
  }
  if (state.gamePhase === "stage8" && nextPhaseName !== "stage8") {
    resetStage8State();
  }
  if (state.gamePhase === "stage7-cutscene" && nextPhaseName !== "stage7-cutscene") {
    resetStage7CutsceneState();
  }
  if (state.gamePhase === "stage9" && nextPhaseName !== "stage9") {
    resetStage9State();
  }
  if (state.gamePhase === "stage10" && nextPhaseName !== "stage10") {
    resetStage10State();
  }
  [
    "stage1",
    "stage1-trans",
    "stage1-cutscene",
    "stage2",
    "stage3",
    "stage3-trans",
    "stage4-cutscene",
    "stage4",
    "stage5",
    "stage6",
    "stage7",
    "stage8",
    "stage9", 
    "stage10"
  ].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.style.display = "none";
  });

  if (dom.mapObject) {
    const useSvgMap = ["stage1-cutscene", "stage2", "stage4-cutscene"].includes(nextPhaseName);
    dom.mapObject.style.display = useSvgMap ? "block" : "none";
  }

  resetActiveTrans();
  updateRegionPopup();
}
function beginPhase({ phaseName, stageId, charId, scale = 8, display = "flex", anim = "idle", showBg = true }) {
  resetAllStageOverlays(phaseName);
  state.gamePhase = phaseName;
  state.lastTime = 0;
  state.isCutsceneMoving = false;
  state.isKnockingBack = false;

  const gameBg = document.getElementById("game-background");
  if (gameBg) gameBg.style.display = showBg ? "block" : "none";

  state.stage = document.getElementById(stageId);
  state.character = document.getElementById(charId);

  if (state.stage) state.stage.style.display = display;
  setScale(scale);
  state.currentAnimation = "";
  setAnimation(anim);
}
export function enterStage1Phase() {
  beginPhase({
    phaseName: "stage1",
    stageId: "stage1",
    charId: "stage1-character",
    scale: 8,
    display: "flex",
    anim: "idle",
    showBg: true
  });

  if (state.character) {
    state.character.style.display = "block";
    state.character.style.zIndex = "30";
  }
  requestAnimationFrame(stage1Loop);
}
export function enterStage1Route1Phase() {
  resetAllStageOverlays("stage1-trans");
  state.gamePhase = "stage1-trans";
  state.lastTime = 0;
  const stage1Trans = document.getElementById("stage1-trans");
  stage1Trans.style.display="flex";
}
export function enterStage1CutscenePhase() {
  beginPhase({
    phaseName: "stage1-cutscene",
    stageId: "stage1-cutscene",
    charId: "stage1-cutscene-character",
    scale: 2,
    display: "block",
    anim: "walk",
    showBg: true
  });

  if (!state.stage) return;
  if (dom.mapObject) state.stage.prepend(dom.mapObject);

  if (state.character) {
    state.character.style.position = "relative";
    state.character.style.display = "block";
  }

  state.targetX = (state.stage.clientWidth - state.displaySize) / 2;
  state.targetY = (state.stage.clientHeight - state.displaySize) / 2;
  state.posX = state.targetX;
  state.posY = 0;

  if (dom.buffalo) {
    dom.buffalo.style.width = state.displaySize + "px";
    dom.buffalo.style.height = state.displaySize + "px";
    dom.buffalo.style.display = "block";
  }

  const leftOffset = state.displaySize + SPRITE_CFG.buffaloGap;
  if (dom.party) {
    dom.party.style.display = "flex";
    dom.party.style.left = state.posX - leftOffset + "px";
    dom.party.style.top = state.posY + "px";
  }

  const s2CutsceneTb = document.getElementById("stage1-cutscene-textbox");
  if (s2CutsceneTb) s2CutsceneTb.style.display = "block";
  if (dom.textbox1) dom.textbox1.style.display = "block";
  if (dom.textbox2) dom.textbox2.style.display = "none";
  if (dom.tbBtn) dom.tbBtn.style.display = "none";
  if (dom.exclamation) dom.exclamation.style.display = "none";

  state.isCutsceneMoving = true;
  state.facingLeft = false;
  updateFacing();

  requestAnimationFrame(stage1CutsceneLoop);
}
export function enterStage2Phase() {
  beginPhase({
    phaseName: "stage2",
    stageId: "stage2",
    charId: "stage2-character",
    scale: 2,
    display: "flex",
    anim: "idle"
  });

  if (!state.stage) return;
  if (dom.mapObject) state.stage.prepend(dom.mapObject);
  if (dom.notificationContainer) dom.notificationContainer.style.display = "block";

  if (state.character) {
    state.character.style.position = "absolute";
    state.character.style.display = "block";
  }

  if (dom.textbox) dom.textbox.style.display = "flex";
  if (dom.textbox3) dom.textbox3.style.display = "flex";

  initialize();
  state.facingLeft = false;
  updateFacing();

  requestAnimationFrame(stage2Loop);
}
export async function enterStage3Phase(
  selectedRegionId = "dong-bang-song-hong",
  selectedInfo = regionInfo["dong-bang-song-hong"]
) {
  resetAllStageOverlays("stage3-trans");
  state.gamePhase = "stage3-trans";
  state.lastTime = 0;
  const stage3Trans = document.getElementById("stage3-trans");
  if (stage3Trans) stage3Trans.style.display = "flex";
  if (state.character) state.character.style.display = "none";
  if (dom.notificationContainer) dom.notificationContainer.style.display = "none";

  const dbshInfo = regionInfo["dong-bang-song-hong"];
  const terrainText = dbshInfo.terrain.toLowerCase();
  const runId = ++transRunId;

  const lines = [
    {
      head: "",
      html:
        selectedRegionId === "dong-bang-song-hong"
          ? `Cộng đồng của bạn đã chọn <b>${dbshInfo.title}</b> — vùng đất ${terrainText} màu mỡ làm nơi dừng chân.`
          : `Bạn muốn định cư ở <b>${selectedInfo.title}</b>, nhưng sau khi cân nhắc kỹ lưỡng, cộng đồng của bạn đã chọn <b>${dbshInfo.title}</b> — một vùng đất ${terrainText} màu mỡ để định cư.`
    },
    {
      head: "Ôn bài nè!!!",
      text: "[Theo sinh thái văn hóa của Julian Steward, địa hình cư trú tuy không quyết định nhưng ảnh hưởng, giới hạn lựa chọn cho hoạt động kinh tế - phương thức sinh kế của nhân vật]"
    },
    {
      head: "",
      text: "Hành trình của bạn đã bắt đầu!"
    }
  ];

  const handle = renderBoxes({
    host: document.body,
    lines,
    style: "wood",
    position: "center",
    mode: "click",
    isValid: () => runId === transRunId && state.gamePhase === "stage3-trans"
  });
  activeTransHandle = handle;

  await handle.promise;
  if (runId !== transRunId || state.gamePhase !== "stage3-trans") return;

  activeTransHandle = null;
  enterStage4CutscenePhase();
}
export async function enterStage4CutscenePhase(options = {}) {
  beginPhase({
    phaseName: "stage4-cutscene",
    stageId: "stage4-cutscene",
    charId: "stage4-character-cutscene",
    scale: 2,
    display: "block",
    anim: "walk",
    showBg: true
  });

  if (!state.stage) return;

  if (dom.mapObject) {
    dom.mapObject.style.display = "block";
    state.stage.prepend(dom.mapObject);

    const doc = dom.mapObject.contentDocument;
    if (!doc || doc.querySelectorAll("[id]").length === 0) {
      await new Promise((resolve) => {
        dom.mapObject.addEventListener("load", resolve, { once: true });
      });
    }
  }

  if (state.gamePhase !== "stage4-cutscene") return;

  if (state.character) {
    state.character.style.position = "absolute";
    state.character.style.display = "block";
    state.character.style.zIndex = "30";
  }

  initialize();

  const dbshCenter = getSvgPathCenter(state.stage, dom.mapObject, "dong-bang-song-hong");
  if (!dbshCenter) {
    state.isCutsceneMoving = false;
    setAnimation("idle");
    enterStage4Phase(options);
    return;
  }

  state.targetX = dbshCenter.x;
  state.targetY = dbshCenter.y;

  const dist = Math.hypot(state.targetX - state.posX, state.targetY - state.posY);

  state.facingLeft = state.targetX < state.posX;
  updateFacing();
  updatePosition();
  setAnimation("walk");

  if (dist <= 2) {
    state.isCutsceneMoving = false;
    setAnimation("idle");
    enterStage4Phase(options);
    return;
  }

  state.isCutsceneMoving = true;
  let finished = false;

  const onArrive = () => {
    if (finished || state.gamePhase !== "stage4-cutscene") return;
    finished = true;
    enterStage4Phase(options);
  };

  requestAnimationFrame((ts) => stage4CutsceneLoop(ts, onArrive));
}
export async function enterStage4Phase(options = {}) {
  const {
    startCol = 24,
    startRow = 12,
    onComplete = null
  } =
    options && typeof options === "object" && !("target" in options)
      ? options
      : {};

  beginPhase({
    phaseName: "stage4-intro",
    stageId: "stage4",
    charId: "stage4-character",
    scale: 2,
    display: "flex",
    anim: "idle",
    showBg: true
  });

  if (!state.stage) return;

  resetStage4IntroState();
  resetStageGameplayState();

  if (state.character) {
    state.character.style.position = "absolute";
    state.character.style.zIndex = "30";
    state.character.style.display = "none";
  }

  await initStageMap({
    frameId: "stage4-map-frame",
    canvasId: "stage4-map-canvas"
  });
  if (state.gamePhase !== "stage4-intro") return;

  const safeTile = findNearestWalkableTile(startCol, startRow);
  setCharacterAtTile(safeTile.col, safeTile.row, "stage4-map-frame");
  state.facingLeft = false;
  updateFacing();

  requestAnimationFrame(stage4IntroLoop);

  await PlayStage4Intro(() => {
    if (state.gamePhase !== "stage4-intro") return;
    startStage4GameplayLoop(onComplete);
  });
}
function startStage4GameplayLoop(onComplete = null) {
  state.gamePhase = "stage4";
  state.lastTime = 0;

  setStage4GameplayOnComplete(() => {
    if (state.gamePhase !== "stage4") return;
    if (typeof onComplete === "function") onComplete();
    enterStage5Phase();
  });

  requestAnimationFrame(stage4Loop);
}
export async function enterStage4GameplayPhase(options = {}) {
  const { startCol = 24, startRow = 12, onComplete = null } =
    options && typeof options === "object" && !("target" in options)
      ? options
      : {};

  beginPhase({
    phaseName: "stage4",
    stageId: "stage4",
    charId: "stage4-character",
    scale: 2,
    display: "flex",
    anim: "idle",
    showBg: true
  });

  if (!state.stage) return;
  resetStageGameplayState();

  const ok = await buildStageWorld({
    stageKey: "stage4",
    frameId: "stage4-map-frame",
    canvasId: "stage4-map-canvas",
    cropContainerId: "stage4-crops",
    crowdId: "stage4-npc-crowd",
    spawnCrops: true,
    spawnBuffalos: true,
    runIntro: false,
    startCol,
    startRow,
    showCharacter: true
  });
  if (!ok || state.gamePhase !== "stage4") return;

  startStage4GameplayLoop(onComplete);
}
export async function enterStage4OutroPhase(options = {}) {
  const { startCol = 24, startRow = 12, onComplete = null } =
    options && typeof options === "object" && !("target" in options)
      ? options
      : {};

  beginPhase({
    phaseName: "stage4",
    stageId: "stage4",
    charId: "stage4-character",
    scale: 2,
    display: "flex",
    anim: "idle",
    showBg: true
  });

  if (!state.stage) return;
  resetStageGameplayState();

  const ok = await buildStageWorld({
    stageKey: "stage4",
    frameId: "stage4-map-frame",
    canvasId: "stage4-map-canvas",
    cropContainerId: "stage4-crops",
    crowdId: "stage4-npc-crowd",
    spawnCrops: true,
    spawnBuffalos: true,
    runIntro: false,
    startCol,
    startRow,
    showCharacter: true
  });
  if (!ok || state.gamePhase !== "stage4") return;

  startStage4GameplayLoop(onComplete);
  return PlayStage4Gameplay(null, { skipHarvest: true });
}
export function enterStage5Phase() {
  document.getElementById("stage4-rain-layer")?.remove();

  beginPhase({
    phaseName: "stage5",
    stageId: "stage5",
    charId: "stage5-character",
    scale: 2,
    display: "flex",
    anim: "idle",
    showBg: false
  });

  if (!state.stage) return;

  if (state.character) {
    state.character.style.position = "absolute";
    state.character.style.display = "block";
    state.character.style.zIndex = "30";
  }

  // Đặt vị trí khởi đầu ở bên trái màn hình và trên nền đất (~92% chiều cao)
  const maxW = state.stage.clientWidth;
  const maxH = state.stage.clientHeight;
  const groundRatio = 0.92;
  state.posX = Math.max(0, Math.min(48, maxW - (state.displaySize || 0)));
  state.posY = Math.max(0, maxH * groundRatio - (state.displaySize || 0));

  state.facingLeft = false;
  updateFacing();
  if (typeof updatePosition === "function") {
    updatePosition();
  } else if (state.character) {
    state.character.style.left = `${state.posX}px`;
    state.character.style.top = `${state.posY}px`;
  }

  resetStage5Quest();
  ensureStage5QuestMark(state, state.stage);
  setStage5OnComplete(() => {
    if (state.gamePhase === "stage5") {
      enterStage6Phase();
    }
  });

  requestAnimationFrame(stage5Loop);
}
export function enterStage6Phase() {
  beginPhase({
    phaseName: "stage6",
    stageId: "stage6",
    charId: "stage6-character",
    scale: 2,
    display: "flex",
    anim: "idle",
    showBg: false
  });

  if (state.character) {
    state.character.style.display = "block";
    state.character.style.zIndex = "30";
  }

  state.facingLeft = false;
  updateFacing();

  resetStage6Quest();
  ensureStage6LeftTextbox(state, state.stage);
  setStage6OnComplete(() => {
    if (state.gamePhase === "stage6") {
      enterStage7CutscenePhase();
    }
  });

  requestAnimationFrame(stage6Loop);
}
export async function enterStage7CutscenePhase(options = {}) {
  const {
    startCol = 19,
    startRow = 9,
    onComplete = null
  } =
    options && typeof options === "object" && !("target" in options)
      ? options
      : {};

  beginPhase({
    phaseName: "stage7-cutscene",
    stageId: "stage7",
    charId: "stage7-character",
    scale: 2,
    display: "flex",
    anim: "idle",
    showBg: true
  });

  if (!state.stage) return;

  if (state.character) {
    state.character.style.position = "absolute";
    state.character.style.zIndex = "30";
    state.character.style.display = "none";
  }

  requestAnimationFrame(stage7CutsceneLoop);

  await playStage7Cutscene(
    () => {
      if (state.gamePhase !== "stage7-cutscene") return;
      if (typeof onComplete === "function") {
        onComplete();
      } else {
        enterStage7Phase();
      }
    },
    { startCol, startRow, showCharacter: false }
  );
}
export async function enterStage7Phase(options = {}) {
  const { startCol = 24, startRow = 12, onComplete = null } =
    options && typeof options === "object" && !("target" in options)
      ? options
      : {};

  beginPhase({
    phaseName: "stage7",
    stageId: "stage7",
    charId: "stage7-character",
    scale: 2,
    display: "flex",
    anim: "idle",
    showBg: true
  });

  if (!state.stage) return;

  installStage7Minigames();
  requestAnimationFrame(stage7Loop);

  await PlayStage7(
    () => {
      if (state.gamePhase !== "stage7") return;

      // Dọn dẹp minigame của Stage 7 trước khi chuyển sang Stage 8
      cleanupStage7Minigames?.();

      if (typeof onComplete === "function") {
        onComplete();
      } else {
        enterStage8Phase();
      }
    },
    {
      startCol,
      startRow,
      launchers: {
        "nem-con": playNemConMinigame,
        "danh-du": playDanhDuMinigame
      }
    }
  );
}
export async function enterStage8Phase(options = {}) {
  const { startCol = 24, startRow = 12, onComplete = null } =
    options && typeof options === "object" && !("target" in options)
      ? options
      : {};

  beginPhase({
    phaseName: "stage8",
    stageId: "stage8",
    charId: "stage8-character",
    scale: 2,
    display: "flex",
    anim: "idle",
    showBg: true
  });

  if (!state.stage) return;
  requestAnimationFrame(stage8Loop);
  await PlayStage8(
    () => {
      if (state.gamePhase !== "stage8") return;
      if (typeof onComplete === "function") {
        onComplete();
      } else {
        enterStage9Phase();
      }
    },
    {
      startCol,
      startRow
    }
  );
}
export async function enterStage9Phase(options = {}) {
  const { startCol = 2, startRow = 12, onComplete = null } =
    options && typeof options === "object" && !("target" in options)
      ? options
      : {};

  beginPhase({
    phaseName: "stage9",
    stageId: "stage9",
    charId: "stage9-character",
    scale: 8,
    display: "flex",
    anim: "idle",
    showBg: true
  });

  if (!state.stage) return;

  requestAnimationFrame(stage9Loop);

  await PlayStage9(
    () => {
      if (state.gamePhase !== "stage9") return;
      if (typeof onComplete === "function") {
        onComplete();
      } else {
        enterStage10Phase();
      }
    },
    {
      startCol,
      startRow
    }
  );
}
const STAGE10_END_IMG_SRC = new URL("../../img/End.png", import.meta.url).href;
const STAGE10_OVERLAY_ID = "stage10-end-overlay";

export function enterStage10Phase() {
  beginPhase({
    phaseName: "stage10",
    stageId: "stage10",
    charId: "stage10-character",
    scale: 2,
    display: "flex",
    anim: "idle",
    showBg: true
  });

  if (state.character) state.character.style.display = "none";

  const host = state.stage || document.body;
  host.querySelectorAll(`#${STAGE10_OVERLAY_ID}`).forEach((el) => el.remove());

  const overlay = document.createElement("div");
  overlay.id = STAGE10_OVERLAY_ID;
  Object.assign(overlay.style, {
    position: "fixed",
    inset: "0",
    zIndex: "220",
    background: "rgba(9, 14, 24, 0.72)",
    backdropFilter: "blur(3px)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "clamp(24px, 5vw, 64px)",
    padding: "32px",
    flexWrap: "wrap",
    fontFamily: '"Courier New", Courier, monospace'
  });

  const endImg = document.createElement("img");
  endImg.src = STAGE10_END_IMG_SRC;
  endImg.alt = "End Game";
  Object.assign(endImg.style, {
    width: "min(360px, 42vw)",
    maxHeight: "72vh",
    objectFit: "contain",
    borderRadius: "14px",
    filter: "drop-shadow(0 14px 32px rgba(0, 0, 0, 0.65))"
  });

  const panel = document.createElement("div");
  Object.assign(panel.style, {
    display: "flex",
    flexDirection: "column",
    gap: "14px",
    maxWidth: "min(520px, 88vw)",
    textAlign: "left"
  });

  const titleEl = document.createElement("div");
  titleEl.textContent = "End Game";
  Object.assign(titleEl.style, {
    fontSize: "clamp(32px, 5vw, 52px)",
    fontWeight: "800",
    letterSpacing: "2px",
    color: "#ffd166",
    textShadow: "0 0 22px rgba(255, 209, 102, 0.35), 0 4px 12px rgba(0, 0, 0, 0.8)"
  });

  const msgEl = document.createElement("p");
  msgEl.textContent =
    "Cảm ơn bạn đã đồng hành qua từng chặng đường và lắng nghe câu chuyện văn hóa này.";
  Object.assign(msgEl.style, {
    margin: "0",
    fontSize: "clamp(16px, 2vw, 22px)",
    lineHeight: "1.6",
    color: "#f4f1ea",
    textShadow: "0 2px 10px rgba(0, 0, 0, 0.75)"
  });

  const creditEl = document.createElement("div");
  creditEl.textContent = "Nội dung: BaPu. Dev: Cá Ngừ";
  Object.assign(creditEl.style, {
    marginTop: "10px",
    paddingTop: "12px",
    borderTop: "1px solid rgba(255, 209, 102, 0.35)",
    fontSize: "clamp(13px, 1.5vw, 16px)",
    letterSpacing: "0.5px",
    color: "#9ad1ff"
  });

  panel.append(titleEl, msgEl, creditEl);
  overlay.append(endImg, panel);
  host.appendChild(overlay);
}
export function resetStage10State() {
  document.querySelectorAll(`#${STAGE10_OVERLAY_ID}`).forEach((el) => el.remove());
  const stage10El = document.getElementById("stage10");
  if (stage10El) {
    stage10El.querySelectorAll(`#${STAGE10_OVERLAY_ID}`).forEach((el) => el.remove());
  }
}