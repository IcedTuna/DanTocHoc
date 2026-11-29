// js/stage7_gameplay.js
import { SPRITE_CFG, state } from "../state.js";
import { getIdleFrameInfo } from "../xGeneral/b_helpers.js";
import { renderBoxes } from "../xGeneral/d_boxRenderer.js";
import {
  buildStageWorld,
  clearVillageCrowd,
  clearVillageCrops,
  spawnVillageCrops,
  getMapHost,
  getMapGridSize,
  findNearestWalkableTile
} from "../xGeneral/c_stageMap.js";

const STAGE7_FRAME_ID = "stage7-map-frame";
const STAGE7_CANVAS_ID = "stage7-map-canvas";
const STAGE7_CROWD_ID = "stage7-npc-crowd";
const STAGE7_CROPS_ID = "stage7-crops";
const STAGE7_NPC_CLASS = "stage7-npc-clone";
const STAGE7_MARKS_LAYER_ID = "stage7-minigame-marks";

export const STAGE7_ANIMATIONS = {
  idle: { label: "IDLE", start: 1, frames: 2 },
  kick: { label: "KICK", start: 3, frames: 2 },
  attack: { label: "ATTACK", start: 5, frames: 2 },
  damage: { label: "DAMAGE", start: 7, frames: 2 },
  walk: { label: "WALK", start: 9, frames: 4 },
  run: { label: "RUN", start: 13, frames: 4 },
  push: { label: "PUSH", start: 17, frames: 4 },
  pull: { label: "PULL", start: 21, frames: 4 },
  jump: { label: "JUMP", start: 25, frames: 8 },
  win: { label: "WIN", start: 33, frames: 4 },
  die: { label: "DIE", start: 37, frames: 4 },
  sit: { label: "SIT", start: 41, frames: 2 }
};

export const PLOW_ROW_START = 8;
export const PLOW_ROW_END = 11;
export const PLOW_START_COL = 23;
export const PLOW_END_COL = 11;

export const QUEST_MARK_SRC = new URL(
  "../../img/quest_mark.png",
  import.meta.url
).href;

export const STAGE7_FINAL_SUMMARY_LINE =
  "Lễ hội xuống đồng (Lồng tồng), cầu mùa (Cố bề) với trò ném còn (tròn – vuông/dương – âm) và đánh đu để cầu mưa.";

// 2 điểm minigame cố định trên đất liền (tránh sông row 12..17 và vùng ruộng col 11..23, row 8..11)
export const STAGE7_MINIGAME_SPOTS = [
  {
    id: "nem-con",
    labelText: "[Ném Còn]",
    alt: "Ném Còn",
    col: 8,
    row: 5
  },
  {
    id: "danh-du",
    labelText: "[Đánh Đu]",
    alt: "Đánh Đu",
    col: 31,
    row: 19
  }
];

const NEM_CON_SPOT = STAGE7_MINIGAME_SPOTS[0];
const DANH_DU_SPOT = STAGE7_MINIGAME_SPOTS[1];

export function buildStage7RiceCoords({
  rowStart = PLOW_ROW_START,
  rowEnd = PLOW_ROW_END,
  startCol = PLOW_START_COL,
  endCol = PLOW_END_COL
} = {}) {
  const minR = Math.min(rowStart, rowEnd);
  const maxR = Math.max(rowStart, rowEnd);
  const minC = Math.min(endCol, startCol);
  const maxC = Math.max(endCol, startCol);

  const coords = [];
  for (let row = minR; row <= maxR; row++) {
    for (let col = minC; col <= maxC; col++) {
      coords.push({ col, row });
    }
  }
  return coords;
}

export const STAGE7_RICE_COORDS = buildStage7RiceCoords();

export const STAGE7_SCATTER_COORDS = [
  // Rải rác phía trên & hai bên (row < 15 -> nhìn về Ném Còn [8, 5])
  { col: 4, row: 3 },
  { col: 12, row: 3 },
  { col: 17, row: 3 },
  { col: 22, row: 4 },
  { col: 26, row: 4 },
  { col: 33, row: 4 },
  { col: 37, row: 5 },
  { col: 42, row: 6 },
  { col: 44, row: 8 },
  { col: 3, row: 9 },
  { col: 28, row: 9 },
  { col: 36, row: 10 },

  // Quanh điểm Ném Còn (8, 5) — lệch nhẹ tự nhiên (row < 15)
  { col: 6, row: 3 },
  { col: 11, row: 3 },
  { col: 7, row: 7 },
  { col: 9, row: 9 },
  { col: 5, row: 6 },
  { col: 12, row: 7 },
  { col: 9, row: 2 },
  { col: 12, row: 4 },

  // Rải rác phía dưới (row >= 15 -> nhìn về Đánh Đu [31, 19])
  { col: 5, row: 19 },
  { col: 10, row: 19 },
  { col: 15, row: 18 },
  { col: 18, row: 20 },
  { col: 23, row: 18 },
  { col: 26, row: 21 },
  { col: 38, row: 19 },
  { col: 41, row: 20 },
  { col: 44, row: 18 },

  // Quanh điểm Đánh Đu (31, 19) — lệch nhẹ tự nhiên (row >= 15)
  { col: 28, row: 17 },
  { col: 34, row: 18 },
  { col: 29, row: 21 },
  { col: 34, row: 19 },
  { col: 29, row: 19 },
  { col: 35, row: 19 },
  { col: 32, row: 21 }
];

let stage7RunId = 0;
let activeStage7BoxHandle = null;
let keydownBound = false;

let gameplayState = {
  initialized: false,
  minigameOpen: false,
  summaryShown: false,
  completedCount: 0,
  completedIds: new Set(),
  spots: [],
  onComplete: null,
  launchers: {}
};

function isStage7Valid(runId) {
  return runId === stage7RunId && state.gamePhase === "stage7";
}

export function isStage7MovementLocked() {
  return Boolean(gameplayState.minigameOpen || gameplayState.summaryShown);
}

export function getStage7CompletedCount() {
  return gameplayState.completedCount;
}

// Sprite mặc định hướng phải; trả về true nếu cần lật ngang (scaleX(-1)) để nhìn sang trái
function shouldFaceMinigame(col, row) {
  const target = row < 15 ? NEM_CON_SPOT : DANH_DU_SPOT;
  return target.col < col;
}

export function spawnStage7ScatteredCharacters(
  coords = STAGE7_SCATTER_COORDS,
  { host = getMapHost(STAGE7_FRAME_ID), cols = 48, rows = 24 } = {}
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
        : shouldFaceMinigame(clampedCol, clampedRow);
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

function clearStage7MinigameMarks() {
  document.getElementById(STAGE7_MARKS_LAYER_ID)?.remove();
}

function renderStage7MinigameMarks(host, cols, rows) {
  clearStage7MinigameMarks();
  if (!host) return;

  const layer = document.createElement("div");
  layer.id = STAGE7_MARKS_LAYER_ID;
  Object.assign(layer.style, {
    position: "absolute",
    inset: "0",
    pointerEvents: "none",
    zIndex: "22"
  });

  const tilePxW = host.clientWidth / cols;
  const tilePxH = host.clientHeight / rows;
  const markSize = Math.max(24, Math.min(tilePxW, tilePxH) * 1.15);

  gameplayState.spots = STAGE7_MINIGAME_SPOTS.map((cfg) => {
    const safe = findNearestWalkableTile(cfg.col, cfg.row, 4);
    const pxX = (safe.col + 0.5) * tilePxW - markSize / 2;
    const pxY = (safe.row + 0.5) * tilePxH - markSize;

    const mark = document.createElement("img");
    mark.className = "stage7-quest-mark";
    mark.dataset.spotId = cfg.id;
    mark.src = QUEST_MARK_SRC;
    mark.alt = cfg.alt;
    Object.assign(mark.style, {
      position: "absolute",
      left: `${pxX}px`,
      top: `${pxY}px`,
      width: `${markSize}px`,
      height: `${markSize}px`,
      objectFit: "contain",
      zIndex: "22",
      cursor: "pointer",
      pointerEvents: "auto"
    });

    const label = document.createElement("div");
    label.className = "stage7-quest-label";
    label.dataset.spotId = cfg.id;
    label.textContent = cfg.labelText;
    Object.assign(label.style, {
      position: "absolute",
      left: `${pxX + markSize / 2}px`,
      top: `${pxY - 22}px`,
      transform: "translateX(-50%)",
      display: "none",
      zIndex: "23",
      pointerEvents: "auto",
      cursor: "pointer",
      padding: "2px 8px",
      borderRadius: "4px",
      background: "rgba(74, 40, 16, 0.9)",
      border: "1px solid #e8b878",
      color: "#fff6dc",
      fontFamily: '"Courier New", Courier, monospace',
      fontSize: "12px",
      fontWeight: "700",
      whiteSpace: "nowrap"
    });

    const onTrigger = () => {
      openStage7Minigame(cfg.id);
    };

    mark.addEventListener("click", onTrigger);
    label.addEventListener("click", onTrigger);

    layer.append(mark, label);

    return {
      ...cfg,
      col: safe.col,
      row: safe.row,
      cols,
      rows,
      completed: gameplayState.completedIds.has(cfg.id),
      near: false,
      markEl: mark,
      labelEl: label
    };
  });

  host.appendChild(layer);
  gameplayState.initialized = true;
}

async function triggerStage7CompletionSummary(runId) {
  if (!isStage7Valid(runId) || gameplayState.summaryShown) return;

  gameplayState.summaryShown = true;
  const host = getMapHost(STAGE7_FRAME_ID) || document.body;

  const handle = renderBoxes({
    host,
    lines: [STAGE7_FINAL_SUMMARY_LINE],
    style: "wood",
    position: "top-right",
    mode: "click",
    isValid: () => isStage7Valid(runId)
  });
  activeStage7BoxHandle = handle;

  await handle.promise;
  if (activeStage7BoxHandle === handle) {
    activeStage7BoxHandle = null;
  }

  if (!isStage7Valid(runId)) return;

  const doneCb = gameplayState.onComplete;
  gameplayState.onComplete = null;
  if (typeof doneCb === "function") {
    doneCb();
  }
}

function resolveLauncher(spotId) {
  if (typeof gameplayState.launchers?.[spotId] === "function") {
    return gameplayState.launchers[spotId];
  }
  const globalMap = window.Stage7Minigames || {};
  if (spotId === "nem-con" && typeof globalMap.nemCon === "function") {
    return globalMap.nemCon;
  }
  if (spotId === "danh-du" && typeof globalMap.danhDu === "function") {
    return globalMap.danhDu;
  }
  return null;
}

export async function openStage7Minigame(spotId) {
  if (!isStage7Valid(stage7RunId)) return;
  if (gameplayState.minigameOpen || gameplayState.summaryShown) return;

  const spot = gameplayState.spots.find((s) => s.id === spotId);
  if (!spot || spot.completed) return;

  const runId = stage7RunId;
  gameplayState.minigameOpen = true;
  if (spot.labelEl) spot.labelEl.style.display = "none";

  const launcher = resolveLauncher(spotId);
  let result = { finished: false };

  if (typeof launcher === "function") {
    result = (await launcher({
      spotId,
      runId,
      stage7Animations: STAGE7_ANIMATIONS,
      onComplete: () => {}
    })) || { finished: false };
  } else {
    console.warn(`[Stage7] Chưa gắn file minigame cho "${spotId}".`);
  }

  if (!isStage7Valid(runId)) return;

  gameplayState.minigameOpen = false;

  // Chỉ khóa điểm và tăng biến đếm khi minigame kết thúc thực sự (không bấm Từ bỏ giữa chừng)
  if (result && result.finished === true && !spot.completed) {
    spot.completed = true;
    gameplayState.completedIds.add(spot.id);
    gameplayState.completedCount += 1;

    spot.markEl?.remove();
    spot.labelEl?.remove();

    if (gameplayState.completedCount >= STAGE7_MINIGAME_SPOTS.length) {
      await triggerStage7CompletionSummary(runId);
    }
  }
}

export function updateStage7GameplayProximity() {
  if (!isStage7Valid(stage7RunId) || !gameplayState.initialized) return;
  if (!state.character || !gameplayState.spots.length) return;

  const host = getMapHost(STAGE7_FRAME_ID);
  if (!host) return;

  const size = state.displaySize || 32;

  for (const spot of gameplayState.spots) {
    if (spot.completed || isStage7MovementLocked()) {
      spot.near = false;
      if (spot.labelEl) spot.labelEl.style.display = "none";
      continue;
    }

    const tilePxW = host.clientWidth / spot.cols;
    const tilePxH = host.clientHeight / spot.rows;
    const pCol = ((state.posX || 0) + size / 2) / tilePxW;
    const pRow = ((state.posY || 0) + size / 2) / tilePxH;

    const near = Math.hypot(pCol - (spot.col + 0.5), pRow - (spot.row + 0.5)) <= 1.75;
    spot.near = near;
    if (spot.labelEl) {
      spot.labelEl.style.display = near ? "block" : "none";
    }
  }
}

if (!keydownBound) {
  keydownBound = true;
  window.addEventListener("keydown", (e) => {
    if (state.gamePhase !== "stage7") return;
    if (e.key !== "f" && e.key !== "F") return;
    if (isStage7MovementLocked()) return;

    const targetSpot = gameplayState.spots.find((s) => !s.completed && s.near);
    if (targetSpot) {
      openStage7Minigame(targetSpot.id);
    }
  });
}

export function resetStage7State() {
  stage7RunId += 1;
  activeStage7BoxHandle?.close();
  activeStage7BoxHandle = null;

  clearVillageCrowd(STAGE7_CROWD_ID);
  clearVillageCrops(STAGE7_CROPS_ID);
  clearStage7MinigameMarks();

  gameplayState = {
    initialized: false,
    minigameOpen: false,
    summaryShown: false,
    completedCount: 0,
    completedIds: new Set(),
    spots: [],
    onComplete: null,
    launchers: {}
  };
}

// Giữ tên hàm PlayStage7 để tương thích ngược với khung cũ
export async function PlayStage7(onComplete = null, options = {}) {
  const {
    startCol = 24,
    startRow = 12,
    scatterCoords = STAGE7_SCATTER_COORDS,
    riceCoords = STAGE7_RICE_COORDS,
    showCharacter = true,
    launchers = null
  } =
    options && typeof options === "object" && !("target" in options)
      ? options
      : {};

  resetStage7State();
  gameplayState.onComplete = typeof onComplete === "function" ? onComplete : null;
  gameplayState.launchers = launchers && typeof launchers === "object" ? launchers : {};

  const runId = stage7RunId;
  const isValid = () => isStage7Valid(runId);

  const ok = await buildStageWorld({
    stageKey: "stage7",
    frameId: STAGE7_FRAME_ID,
    canvasId: STAGE7_CANVAS_ID,
    crowdId: STAGE7_CROWD_ID,
    cropContainerId: STAGE7_CROPS_ID,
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

  spawnVillageCrops({
    host,
    cropContainerId: STAGE7_CROPS_ID,
    coords: riceCoords,
    cols,
    rows
  });
  if (!isValid()) return false;

  spawnStage7ScatteredCharacters(scatterCoords, { host, cols, rows });
  if (!isValid()) return false;

  renderStage7MinigameMarks(host, cols, rows);
  updateStage7GameplayProximity();

  return true;
}