// stage4/stage4_gameplay.js
import { state, SPRITE_CFG } from "../state.js";
import { updateFacing, updatePosition, setAnimation } from "../xGeneral/b_helpers.js";
import {
  sleep,
  getMapHost,
  getMapGridSize,
  pickRandomMapTile,
  fetchJsonSafe,
  findNearestWalkableTile,
  canMoveMapTo
} from "../xGeneral/c_stageMap.js";
import {
  PlayStage4Outro,
  cleanupStage4Outro
} from "./stage4_outro.js";
import { renderBoxes } from "../xGeneral/d_boxRenderer.js";

export const RUONG_MAP_URL = new URL(
  "../mapGenerate/map/Ruộng.json",
  import.meta.url
).href;

export const SONG_MAP_URL = new URL(
  "../mapGenerate/map/Sông.json",
  import.meta.url
).href;

export const NHA_MAP_URL = new URL(
  "../mapGenerate/map/Nhà.json",
  import.meta.url
).href;

export const NHIEU_NHA_MAP_URL = new URL(
  "../mapGenerate/map/Nhiều Nhà.json",
  import.meta.url
).href;

export const CAYY_MAP_URL = new URL(
  "../mapGenerate/map/Câyy.json",
  import.meta.url
).href;

export const QUEST_MARK_SRC = new URL(
  "../../img/quest_mark.png",
  import.meta.url
).href;

let questRunToken = 0;
let questKeydownBound = false;

let questState = {
  initializedInLoop: false,
  active: false,
  completed: false,
  movingDisabled: false,
  rainStarted: false,
  markTile: null,
  onComplete: null,
  inventory: new Map()
};

function isRunValid(runToken) {
  return runToken === questRunToken;
}
export function renderQuestSummaryBox(show = false, inventory = null) {
  const box = document.getElementById("stage4-quest-summary-box");
  const listEl = document.getElementById("stage4-quest-summary-list");
  if (!box || !listEl) return;

  const entries = inventory ? [...inventory.entries()] : [];
  listEl.replaceChildren(
    ...(entries.length
      ? entries.map(([item, qty]) => {
          const row = document.createElement("div");
          row.textContent = `• ${item} x${qty}`;
          return row;
        })
      : [Object.assign(document.createElement("div"), { textContent: "Chưa có vật phẩm" })])
  );

  box.style.display = show ? "block" : "none";
}
export function isStage4MovingDisabled() {
  return Boolean(questState.movingDisabled);
}
export function setStage4GameplayOnComplete(onComplete) {
  questState.onComplete = typeof onComplete === "function" ? onComplete : null;
}
function grantRandomItem(name, min = 1, max = 3) {
  const qty = Math.floor(Math.random() * (max - min + 1)) + min;
  questState.inventory.set(name, (questState.inventory.get(name) || 0) + qty);
  spawnPopupText(`+x${qty} ${name}`);
}
function spawnPopupText(label) {
  const host = getMapHost("stage4-map-frame");
  if (!host || !state.character) return;

  const popup = document.createElement("div");
  popup.className = "stage4-loot-popup";
  popup.textContent = label;
  popup.style.left = `${(state.posX || 0) + (state.displaySize || 32) / 2}px`;
  popup.style.top = `${(state.posY || 0) - 8}px`;

  host.appendChild(popup);
  requestAnimationFrame(() => popup.classList.add("is-shown"));
  setTimeout(() => {
    popup.classList.remove("is-shown");
    popup.classList.add("is-fading");
  }, 550);
  setTimeout(() => popup.remove(), 950);
}
async function moveCharToTile(targetCol, targetRow, cols, rows, runToken, speedFactor = 0.75) {
  const host = getMapHost("stage4-map-frame");
  if (!host || !state.character) return;

  const clampedCol = Math.max(0, Math.min(cols - 1, targetCol));
  const clampedRow = Math.max(0, Math.min(rows - 1, targetRow));
  const safe = findNearestWalkableTile(clampedCol, clampedRow, 5);
  const tilePxW = host.clientWidth / cols;
  const tilePxH = host.clientHeight / rows;
  const size = state.displaySize || 32;

  const goalX = (safe.col + 0.5) * tilePxW - size / 2;
  const goalY = (safe.row + 0.5) * tilePxH - size / 2;

  let lastTs = performance.now();

  await new Promise((resolve) => {
    function tick(now) {
      if (!isRunValid(runToken) || state.gamePhase !== "stage4") {
        return resolve();
      }

      const dt = Math.min(50, now - lastTs);
      lastTs = now;

      const dx = goalX - state.posX;
      const dy = goalY - state.posY;
      const dist = Math.hypot(dx, dy);

      if (dist <= 4) {
        state.posX = goalX;
        state.posY = goalY;
        updatePosition();
        setAnimation("idle");
        return resolve();
      }

      const speed = (SPRITE_CFG.speed || 120) * speedFactor;
      const step = Math.min(dist, (speed * dt) / 1000);
      const vx = (dx / dist) * step;
      const vy = (dy / dist) * step;

      if (Math.abs(vx) > 0.05) {
        state.facingLeft = vx < 0;
        updateFacing();
      }

      const candX = state.posX + vx;
      const candY = state.posY + vy;

      if (canMoveMapTo(candX, candY, host.clientWidth, host.clientHeight)) {
        state.posX = candX;
        state.posY = candY;
      } else {
        state.posX = goalX;
        state.posY = goalY;
        updatePosition();
        setAnimation("idle");
        return resolve();
      }

      updatePosition();
      setAnimation("walk");
      requestAnimationFrame(tick);
    }

    requestAnimationFrame(tick);
  });
}
function prepareHarvestQuestUI(onComplete) {
  if (typeof onComplete === "function") {
    questState.onComplete = onComplete;
  }

  questState.active = true;
  questState.movingDisabled = true;
  questState.inventory.clear();

  for (const id of ["stage4-quest-mark", "stage4-quest-label"]) {
    document.getElementById(id)?.style.setProperty("display", "none");
  }
}
async function grantStopRewards(items, runToken) {
  for (const { name, min, max, delay = 0 } of items) {
    if (!isRunValid(runToken)) return false;
    grantRandomItem(name, min, max);
    if (delay > 0) await sleep(delay);
  }
  return isRunValid(runToken);
}
function buildHarvestStops({ songData, nhaData, cayyData }) {
  const songTile = pickRandomMapTile(songData, 2);
  const nhaTile = pickRandomMapTile(nhaData, 2);
  const cayyTile = pickRandomMapTile(cayyData, 2);
  const cayySize = getMapGridSize(cayyData);

  return [
    questState.markTile && {
      tile: questState.markTile,
      items: [{ name: "Gạo tẻ", min: 2, max: 4, delay: 1000 }],
    },
    songTile && {
      tile: songTile,
      items: [
        { name: "Cá", min: 4, max: 8, delay: 500 },
        { name: "Ốc", min: 2, max: 5, delay: 500 },
        { name: "Cua", min: 2, max: 5, delay: 700 },
      ],
    },
    nhaTile && {
      tile: nhaTile,
      items: [
        { name: "Thịt gà", min: 1, max: 3, delay: 700 },
        { name: "Thịt lợn", min: 1, max: 3, delay: 700 },
      ],
    },
    cayyTile && {
      tile: {
        ...cayyTile,
        col: Math.min(cayySize.cols - 1, cayyTile.col + 1),
        row: Math.min(cayySize.rows - 1, cayyTile.row + 1)
      },
      items: [
        { name: "Măng", min: 1, max: 3, delay: 700 },
        { name: "Rau rừng", min: 1, max: 3, delay: 700 },
      ],
    },
  ].filter(Boolean);
}
async function finishHarvestQuest(runToken, isValid) {
  questState.active = false;
  questState.completed = true;
  questState.movingDisabled = false;

  const outroValid = () =>
    typeof isValid === "function" ? isValid() : isRunValid(runToken);

  await PlayStage4Outro({
    isValid: outroValid,
    onLockMovement: () => {
      questState.movingDisabled = true;
    },
    onUnlockMovement: () => {
      questState.movingDisabled = false;
    },
    onRainStarted: () => {
      questState.rainStarted = true;
    }
  });
}
export async function playQuestNarrationGroup(groupName, isValid, inventory = null) {
  const host = document.getElementById("stage4-map-frame") || document.getElementById("stage4");
  if (!host) return;

  await renderBoxes({
    host,
    groupKey: `stage4-${groupName}`,
    style: "wood",
    position: "bottom-center",
    mode: "click",
    summaryInventory: inventory,
    isValid
  }).promise;
}
export async function PlayStage4Gameplay(onComplete = null, options = {}) {
  const { skipHarvest = false } =
    options && typeof options === "object" && !("target" in options)
      ? options
      : {};

  if (!skipHarvest && (questState.active || questState.completed)) return;

  if (skipHarvest) {
    questRunToken += 1;
    cleanupStage4Outro();
  }

  ["stage4-quest-mark", "stage4-quest-label"].forEach((id) =>
    document.getElementById(id)?.remove()
  );
  document.querySelectorAll(".stage4-loot-popup").forEach((el) => el.remove());

  prepareHarvestQuestUI(onComplete);
  questState.rainStarted = false;

  const runToken = questRunToken;
  const isValid = () => isRunValid(runToken) && state.gamePhase === "stage4";

  if (!skipHarvest) {
    const [songData, nhaData, cayyData] = await Promise.all([
      fetchJsonSafe(SONG_MAP_URL),
      fetchJsonSafe(NHA_MAP_URL),
      fetchJsonSafe(CAYY_MAP_URL),
    ]);
    if (!isValid()) return;

    const stops = buildHarvestStops({ songData, nhaData, cayyData });

    for (const { tile, items } of stops) {
      if (!isValid()) return;
      await moveCharToTile(tile.col, tile.row, tile.cols, tile.rows, runToken);
      if (!isValid()) return;

      const granted = await grantStopRewards(items, runToken);
      if (!granted || !isValid()) return;
    }

    await playQuestNarrationGroup("post-harvest", isValid, questState.inventory);
    if (!isValid()) return;
  }

  await finishHarvestQuest(runToken, isValid);
  if (!isValid()) return;

  const doneCallback = questState.onComplete;
  questState.onComplete = null;
  doneCallback?.();
}
export async function ensureStage4GameplayInLoop(onComplete = null) {
  if (typeof onComplete === "function" && !questState.onComplete) {
    questState.onComplete = onComplete;
  }
  if (state.gamePhase !== "stage4" || questState.initializedInLoop) return;

  const host = getMapHost("stage4-map-frame");
  const ruongData = await fetchJsonSafe(RUONG_MAP_URL);
  if (!host || !ruongData || state.gamePhase !== "stage4") return;

  const tile = pickRandomMapTile(ruongData, 2);
  if (!tile) return;

  const safeMarkTile = findNearestWalkableTile(tile.col, tile.row, 5);
  questState.markTile = { ...safeMarkTile, cols: tile.cols, rows: tile.rows };
  questState.initializedInLoop = true;

  const tilePxW = host.clientWidth / tile.cols;
  const tilePxH = host.clientHeight / tile.rows;
  const markSize = Math.max(24, Math.min(tilePxW, tilePxH) * 1.15);
  const pxX = (questState.markTile.col + 0.5) * tilePxW - markSize / 2;
  const pxY = (questState.markTile.row + 0.5) * tilePxH - markSize;

  document.getElementById("stage4-quest-mark")?.remove();
  document.getElementById("stage4-quest-label")?.remove();

  const mark = document.createElement("img");
  mark.id = "stage4-quest-mark";
  mark.src = QUEST_MARK_SRC;
  mark.alt = "Thu Hoạch";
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
  label.id = "stage4-quest-label";
  label.textContent = "[F]Thu Hoạch";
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

  const handleActivate = () => {
    if (!questState.active && !questState.completed && label.style.display !== "none") {
      PlayStage4Gameplay();
    }
  };

  mark.addEventListener("click", handleActivate);
  label.addEventListener("click", handleActivate);

  host.appendChild(mark);
  host.appendChild(label);
  renderQuestSummaryBox(false);
}
export function updateStage4QuestProximity() {
  if (state.gamePhase !== "stage4" || !questState.markTile || !state.character) return;

  const host = getMapHost("stage4-map-frame");
  const label = document.getElementById("stage4-quest-label");
  if (!host || !label) return;

  if (questState.active || questState.completed || questState.movingDisabled) {
    label.style.display = "none";
    return;
  }

  const { col, row, cols, rows } = questState.markTile;
  const tilePxW = host.clientWidth / cols;
  const tilePxH = host.clientHeight / rows;
  const size = state.displaySize || 32;

  const pCol = ((state.posX || 0) + size / 2) / tilePxW;
  const pRow = ((state.posY || 0) + size / 2) / tilePxH;

  const near = Math.hypot(pCol - (col + 0.5), pRow - (row + 0.5)) <= 1.75;
  label.style.display = near ? "block" : "none";
}
if (!questKeydownBound) {
  questKeydownBound = true;
  window.addEventListener("keydown", (e) => {
    if (state.gamePhase !== "stage4") return;
    if (e.key === "f" || e.key === "F") {
      const label = document.getElementById("stage4-quest-label");
      if (
        label &&
        label.style.display !== "none" &&
        !questState.active &&
        !questState.completed
      ) {
        PlayStage4Gameplay();
      }
    }
  });
}
export function resetStageGameplayState() {
  questRunToken += 1;
  cleanupStage4Outro();

  questState = {
    initializedInLoop: false,
    active: false,
    completed: false,
    movingDisabled: false,
    rainStarted: false,
    markTile: null,
    onComplete: null,
    inventory: new Map()
  };

  ["stage4-quest-mark", "stage4-quest-label"].forEach((id) =>
    document.getElementById(id)?.remove()
  );
  document.querySelectorAll(".stage4-loot-popup").forEach((el) => el.remove());

  const summaryBox = document.getElementById("stage4-quest-summary-box");
  if (summaryBox) summaryBox.style.display = "none";

  const dialogOverlay = document.getElementById("stage4-quest-dialog-overlay");
  if (dialogOverlay) dialogOverlay.style.display = "none";
}