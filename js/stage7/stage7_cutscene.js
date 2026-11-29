// js/stage7_cutscene.js
import { SPRITE_CFG, state } from "../state.js";
import { getIdleFrameInfo } from "../xGeneral/b_helpers.js";
import { renderBoxes } from "../xGeneral/d_boxRenderer.js";
import {
  buildStageWorld,
  clearVillageCrowd,
  clearVillageCrops,
  clearVillageBuffalos,
  getMapHost,
  getMapGridSize
} from "../xGeneral/c_stageMap.js";

const STAGE7_CUTSCENE_PHASE = "stage7-cutscene";
const STAGE7_FRAME_ID = "stage7-map-frame";
const STAGE7_CANVAS_ID = "stage7-map-canvas";
const STAGE7_CROWD_ID = "stage7-npc-crowd";
const STAGE7_NPC_CLASS = "stage7-npc-clone";
const STAGE7_PLOW_NPCS_ID = "stage7-plow-npcs";
const STAGE7_PLOW_CROPS_ID = "stage7-plow-crops";
const STAGE7_PLOW_BUFFALOS_ID = "stage7-plow-buffalos";

const PLOW_ROW_START = 8;
const PLOW_ROW_END = 11;
const PLOW_START_COL = 23;
const PLOW_END_COL = 11;

export const STAGE7_SCATTER_COORDS = [
  // --- Vòng bao rộng bán kính 5–15 ô quanh tâm (col: 19, row: 9), né dải sông row 12..17 ---
  { col: 19, row: 2 },
  { col: 23, row: 5 },
  { col: 13, row: 2 },
  { col: 30, row: 5 },
  { col: 5, row: 6 },
  { col: 3, row: 9 },
  { col: 28, row: 11 },
  { col: 7, row: 8 },
  { col: 26, row: 5 },
  { col: 12, row: 5 },

  // Vành dưới qua bên kia sông (row 18..22, r = 9..15 từ tâm)
  { col: 12, row: 18 },
  { col: 7, row: 17 },
  { col: 22, row: 18 },
  { col: 36, row: 19 },
  { col: 10, row: 21 },
  { col: 20, row: 22 },
  { col: 25, row: 22 },

  // --- Rải rác xa hơn khắp map (kể cả góc xa & các row dưới) ---
  { col: 3, row: 3 },
  { col: 38, row: 4 },
  { col: 44, row: 7 },
  { col: 4, row: 19 },
  { col: 34, row: 21 },
  { col: 42, row: 21 },
  { col: 46, row: 19 }
];

let cutsceneRunId = 0;
let plowSessionSeq = 0;
let activeCutsceneBoxHandle = null;
let activeHideBoxTimeout = null;
let plowRuntime = null;

function isCutsceneValid(runId) {
  return runId === cutsceneRunId && state.gamePhase === STAGE7_CUTSCENE_PHASE;
}

export function clearStage7PlowLayer(host = getMapHost(STAGE7_FRAME_ID)) {
  document.getElementById(STAGE7_PLOW_NPCS_ID)?.remove();
  clearVillageCrops(STAGE7_PLOW_CROPS_ID);
  clearVillageBuffalos(STAGE7_PLOW_BUFFALOS_ID);

  const scopes = [host, document].filter(Boolean);
  for (const scope of scopes) {
    scope
      .querySelectorAll(".stage7-plow-npc, .stage7-plow-buffalo, .stage7-plowed-rice")
      .forEach((el) => el.remove());
  }
}

export function getFaceTargetFlip(col, targetCol = 19) {
  if (Math.abs(col - targetCol) < 0.5) {
    return Boolean(state.facingLeft);
  }
  return col > targetCol;
}

export function spawnStage7CutsceneCrowd(
  coords = STAGE7_SCATTER_COORDS,
  {
    host = getMapHost(STAGE7_FRAME_ID),
    cols = 48,
    rows = 24,
    targetCol = 19
  } = {}
) {
  if (!state.character || !host) return;

  clearVillageCrowd(STAGE7_CROWD_ID);
  if (!Array.isArray(coords) || !coords.length) return;

  const crowdEl = document.createElement("div");
  crowdEl.id = STAGE7_CROWD_ID;
  Object.assign(crowdEl.style, {
    position: "absolute",
    inset: "0",
    pointerEvents: "none",
    zIndex: "25"
  });
  host.appendChild(crowdEl);

  const computed = getComputedStyle(state.character);
  const { frameNumber } = getIdleFrameInfo();
  const initIdx = Math.max(0, frameNumber - 1);
  const spriteCols = SPRITE_CFG.columns || 4;
  const initBgPos = `-${(initIdx % spriteCols) * state.displaySize}px -${Math.floor(initIdx / spriteCols) * state.displaySize}px`;

  coords.forEach((pt, idx) => {
    const clampedCol = Math.max(0, Math.min(cols, Number(pt.col) || 0));
    const clampedRow = Math.max(0, Math.min(rows, Number(pt.row) || 0));
    const flip =
      typeof pt.flip === "boolean"
        ? pt.flip
        : getFaceTargetFlip(clampedCol, targetCol);
    const sx = flip ? -1 : 1;

    const npc = state.character.cloneNode(true);
    npc.removeAttribute("id");
    npc.classList.add("village-npc-clone", STAGE7_NPC_CLASS);
    npc.dataset.col = String(clampedCol);
    npc.dataset.row = String(clampedRow);
    npc.dataset.flip = flip ? "1" : "0";
    npc.dataset.index = String(idx);

    npc.style.position = "absolute";
    npc.style.left = `${((clampedCol + 0.5) / cols) * 100}%`;
    npc.style.top = `${((clampedRow + 0.5) / rows) * 100}%`;
    npc.style.width = computed.width;
    npc.style.height = computed.height;
    npc.style.backgroundSize = computed.backgroundSize;
    npc.style.backgroundPosition = computed.backgroundPosition || initBgPos;
    npc.style.display = "block";
    npc.style.opacity = "1";
    npc.style.transform = `translate(-50%, -50%) scaleX(${sx}) scale(1)`;
    npc.style.zIndex = String(10 + Math.round(clampedRow));

    crowdEl.appendChild(npc);
  });
}

function createPlowContainers(host) {
  clearStage7PlowLayer(host);

  const cropContainer = document.createElement("div");
  cropContainer.id = STAGE7_PLOW_CROPS_ID;
  Object.assign(cropContainer.style, {
    position: "absolute",
    inset: "0",
    pointerEvents: "none",
    zIndex: "8"
  });

  const buffaloContainer = document.createElement("div");
  buffaloContainer.id = STAGE7_PLOW_BUFFALOS_ID;
  Object.assign(buffaloContainer.style, {
    position: "absolute",
    inset: "0",
    pointerEvents: "none",
    zIndex: "9"
  });

  const npcContainer = document.createElement("div");
  npcContainer.id = STAGE7_PLOW_NPCS_ID;
  Object.assign(npcContainer.style, {
    position: "absolute",
    inset: "0",
    pointerEvents: "none",
    zIndex: "26"
  });

  host.append(cropContainer, buffaloContainer, npcContainer);
  return { cropContainer, buffaloContainer, npcContainer };
}

function appendRiceSprite(cropContainer, col, row, cols, rows, src = new URL("../../img/Cây Lúa.png", import.meta.url).href) {
  const tileW = cropContainer.clientWidth / cols;
  const tileH = cropContainer.clientHeight / rows;
  const size = Math.max(14, Math.min(tileW, tileH) * 0.9);

  const img = document.createElement("img");
  img.className = "village-crop stage7-plowed-rice";
  img.src = src;
  img.alt = "Cây Lúa";
  img.dataset.col = String(col);
  img.dataset.row = String(row);
  Object.assign(img.style, {
    position: "absolute",
    left: `${(col + 0.5) * tileW - size / 2}px`,
    top: `${(row + 0.5) * tileH - size / 2}px`,
    width: `${size}px`,
    height: `${size}px`,
    display: "block",
    objectFit: "contain",
    pointerEvents: "none",
    zIndex: String(8 + row)
  });

  cropContainer.appendChild(img);
}

function createPlowUnit(
  npcContainer,
  buffaloContainer,
  {
    sessionId,
    row,
    orderIndex,
    startNpcCol,
    cols,
    rows,
    computedChar,
    initBgPos,
    buffaloSrc = new URL("../../img/Buffalo.png", import.meta.url).href,
  }
) {
  const npc = state.character.cloneNode(true);
  npc.removeAttribute("id");
  npc.classList.add("village-npc-clone", STAGE7_NPC_CLASS, "stage7-plow-npc");
  npc.dataset.sessionId = String(sessionId);
  npc.dataset.row = String(row);
  npc.dataset.index = String(orderIndex);

  const sx = -1;
  npc.style.position = "absolute";
  npc.style.width = computedChar.width;
  npc.style.height = computedChar.height;
  npc.style.backgroundSize = computedChar.backgroundSize;
  npc.style.backgroundPosition = computedChar.backgroundPosition || initBgPos;
  npc.style.display = "block";
  npc.style.opacity = "1";
  npc.style.zIndex = String(12 + row);

  const buffalo = document.createElement("img");
  buffalo.className = "village-buffalo stage7-plow-buffalo";
  buffalo.src = buffaloSrc;
  buffalo.alt = "Trâu";
  buffalo.dataset.sessionId = String(sessionId);
  buffalo.dataset.row = String(row);
  buffalo.dataset.index = String(orderIndex);

  const tileW = buffaloContainer.clientWidth / cols;
  const tileH = buffaloContainer.clientHeight / rows;
  const buffaloSize = Math.max(18, Math.min(tileW, tileH) * 1.15);

  Object.assign(buffalo.style, {
    position: "absolute",
    width: `${buffaloSize}px`,
    height: `${buffaloSize}px`,
    display: "block",
    objectFit: "contain",
    pointerEvents: "none",
    transform: "translate(-50%, -50%) scaleX(-1)",
    zIndex: String(12 + row)
  });

  npcContainer.appendChild(npc);
  buffaloContainer.appendChild(buffalo);

  const setCols = (npcCol) => {
    const buffaloCol = npcCol + 1;
    npc.dataset.col = String(npcCol);
    buffalo.dataset.col = String(buffaloCol);

    npc.style.left = `${((npcCol + 0.5) / cols) * 100}%`;
    npc.style.top = `${((row + 0.5) / rows) * 100}%`;
    npc.style.transform = `translate(-50%, -50%) scaleX(${sx}) scale(1)`;

    buffalo.style.left = `${((buffaloCol + 0.5) / cols) * 100}%`;
    buffalo.style.top = `${((row + 0.5) / rows) * 100}%`;
  };

  const destroy = () => {
    npc.remove();
    buffalo.remove();
  };

  setCols(startNpcCol);
  return { npc, buffalo, setCols, destroy };
}

function initPlowingRuntime({
  runId,
  host,
  cols = 48,
  rows = 24,
  rowStart = PLOW_ROW_START,
  rowEnd = PLOW_ROW_END,
  startCol = PLOW_START_COL,
  endCol = PLOW_END_COL,
  minStepMs = 750,
  maxStepMs = 1500,
  onStarted,
  onComplete
}) {
  const sessionId = ++plowSessionSeq;

  if (!state.character || !host) {
    onStarted?.();
    onComplete?.();
    plowRuntime = null;
    return;
  }

  const { cropContainer, buffaloContainer, npcContainer } = createPlowContainers(host);
  const computedChar = getComputedStyle(state.character);
  const { frameNumber } = getIdleFrameInfo();
  const initIdx = Math.max(0, frameNumber - 1);
  const spriteCols = SPRITE_CFG.columns || 4;
  const initBgPos = `-${(initIdx % spriteCols) * state.displaySize}px -${Math.floor(initIdx / spriteCols) * state.displaySize}px`;

  const tracks = [];
  for (let r = rowStart, orderIdx = 0; r <= rowEnd; r++, orderIdx++) {
    const stepDelay =
      minStepMs + Math.floor(Math.random() * (maxStepMs - minStepMs + 1));
    const currentNpcCol = startCol;
    const unit = createPlowUnit(npcContainer, buffaloContainer, {
      sessionId,
      row: r,
      orderIndex: orderIdx,
      startNpcCol: currentNpcCol,
      cols,
      rows,
      computedChar,
      initBgPos
    });

    tracks.push({
      row: r,
      currentNpcCol,
      stepDelay,
      elapsedMs: 0,
      done: false,
      unit
    });
  }

  plowRuntime = {
    runId,
    sessionId,
    host,
    cols,
    rows,
    endCol,
    cropContainer,
    tracks,
    completed: false,
    onComplete
  };

  onStarted?.();
}

export function stepStage7Cutscene(deltaTime) {
  if (!plowRuntime || plowRuntime.completed) return;

  const { runId, sessionId } = plowRuntime;
  if (!isCutsceneValid(runId) || sessionId !== plowSessionSeq) {
    resetStage7CutsceneState();
    return;
  }

  const dt = Math.min(Math.max(0, Number(deltaTime) || 0), 100);
  if (!dt) return;

  let allDone = true;

  for (const tr of plowRuntime.tracks) {
    if (tr.done) continue;
    allDone = false;
    tr.elapsedMs += dt;

    while (!tr.done && tr.elapsedMs >= tr.stepDelay) {
      tr.elapsedMs -= tr.stepDelay;

      const departedBuffaloCol = tr.currentNpcCol + 1;
      if (departedBuffaloCol >= plowRuntime.endCol) {
        appendRiceSprite(
          plowRuntime.cropContainer,
          departedBuffaloCol,
          tr.row,
          plowRuntime.cols,
          plowRuntime.rows
        );
      }

      if (departedBuffaloCol <= plowRuntime.endCol) {
        tr.unit.destroy();
        tr.done = true;
        break;
      }

      tr.currentNpcCol -= 1;
      tr.unit.setCols(tr.currentNpcCol);
    }
  }

  if (allDone) {
    plowRuntime.completed = true;
    const finishCb = plowRuntime.onComplete;
    plowRuntime = null;
    finishCb?.();
  }
}

export function resetStage7CutsceneState() {
  cutsceneRunId += 1;
  plowSessionSeq += 1;

  const host = plowRuntime?.host || getMapHost(STAGE7_FRAME_ID);
  if (plowRuntime?.tracks?.length) {
    for (const tr of plowRuntime.tracks) {
      tr.unit?.destroy();
    }
  }
  plowRuntime = null;

  if (activeHideBoxTimeout !== null) {
    clearTimeout(activeHideBoxTimeout);
    activeHideBoxTimeout = null;
  }

  activeCutsceneBoxHandle?.close();
  activeCutsceneBoxHandle = null;

  clearVillageCrowd(STAGE7_CROWD_ID);
  clearStage7PlowLayer(host);
}

export async function playStage7Cutscene(onComplete = null, options = {}) {
  const {
    startCol = 19,
    startRow = 9,
    targetCol = startCol,
    scatterCoords = STAGE7_SCATTER_COORDS,
    boxLines = ["Lễ hội xuống đồng..."],
    boxGroupKey = null,
    boxStyle = "wood",
    boxPosition = "top-right",
    boxMode = "time",
    boxHideAfterPlowMs = 5000,
    minStepMs = 500,
    maxStepMs = 1000,
    showCharacter = false
  } =
    options && typeof options === "object" && !("target" in options)
      ? options
      : {};

  resetStage7CutsceneState();
  const runId = cutsceneRunId;
  const isValid = () => isCutsceneValid(runId);

  const initialHost = getMapHost(STAGE7_FRAME_ID) || document.body;

  const boxHandle = renderBoxes({
    host: initialHost,
    groupKey: boxGroupKey || undefined,
    lines: Array.isArray(boxLines) && boxLines.length ? boxLines : undefined,
    style: boxStyle,
    position: boxPosition,
    mode: boxMode,
    duration: Math.max(boxHideAfterPlowMs + 4000, 9000),
    isValid
  });
  activeCutsceneBoxHandle = boxHandle;

  const ok = await buildStageWorld({
    stageKey: "stage7",
    frameId: STAGE7_FRAME_ID,
    canvasId: STAGE7_CANVAS_ID,
    crowdId: STAGE7_CROWD_ID,
    cropContainerId: STAGE7_PLOW_CROPS_ID,
    buffaloContainerId: STAGE7_PLOW_BUFFALOS_ID,
    spawnCrops: false,
    spawnBuffalos: false,
    runIntro: false,
    startCol,
    startRow,
    showCharacter,
    isStale: () => !isValid()
  });

  if (!ok || !isValid()) return false;

  const host = getMapHost(STAGE7_FRAME_ID);
  const { cols, rows } = getMapGridSize(null);

  spawnStage7CutsceneCrowd(scatterCoords, { host, cols, rows, targetCol });
  if (!isValid()) return false;

  initPlowingRuntime({
    runId,
    host,
    cols,
    rows,
    rowStart: PLOW_ROW_START,
    rowEnd: PLOW_ROW_END,
    startCol: PLOW_START_COL,
    endCol: PLOW_END_COL,
    minStepMs,
    maxStepMs,
    onStarted: () => {
      if (!isValid() || boxHideAfterPlowMs <= 0) return;
      activeHideBoxTimeout = setTimeout(() => {
        activeHideBoxTimeout = null;
        if (!isValid()) return;
        activeCutsceneBoxHandle?.close();
        activeCutsceneBoxHandle = null;
      }, boxHideAfterPlowMs);
    },
    onComplete: () => {
      if (!isValid()) return;
      resetStage7CutsceneState();
      if (typeof onComplete === "function") {
        onComplete();
      }
    }
  });

  return true;
}