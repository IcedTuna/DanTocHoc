// js/stage8_story.js
import { SPRITE_CFG, state } from "../state.js";
import { getIdleFrameInfo } from "../xGeneral/b_helpers.js";
import { renderBoxes } from "../xGeneral/d_boxRenderer.js";
import {
  buildStageWorld,
  clearVillageCrowd,
  getMapHost,
  getMapGridSize
} from "../xGeneral/c_stageMap.js";

const STAGE8_FRAME_ID = "stage8-map-frame";
const STAGE8_CANVAS_ID = "stage8-map-canvas";
const STAGE8_CROWD_ID = "stage8-npc-crowd";
const STAGE8_NIGHT_OVERLAY_ID = "stage8-night-overlay";
const STAGE8_FIRE_GIF_ID = "stage8-bonfire-gif";
const STAGE8_VIDEO_OVERLAY_ID = "stage8-dance-video-overlay";
const RUOU_IMG_SRC = new URL("../../img/Ruou.png", import.meta.url).href;
export const STAGE8_STORY_LINE =
  "Ban đêm, người quân quây quần bên ánh lửa, múa xòe và uống rượu cần...";

// Bạn có thể trỏ tới file gif lửa thực tế trong dự án, ví dụ: ../../img/bonfire.gif
export const BONFIRE_GIF_SRC = new URL(
  "../../img/fire.gif",
  import.meta.url
).href;

export const STAGE8_DANCE_VIDEO = {
  width: 360,
  height: 640,
  src: "https://www.youtube.com/embed/DsvvjWUjT_s",
  title: "Múa xòe dân tộc",
  allow:
    "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
};

// Cụm tọa độ các ô House trích xuất từ map của Stage 8
export const STAGE8_HOUSE_COORDS = [
  { col: 35, row: 4 }, { col: 36, row: 4 }, { col: 37, row: 4 },
  { col: 35, row: 5 }, { col: 36, row: 5 }, { col: 37, row: 5 },
  { col: 35, row: 6 }, { col: 36, row: 6 }, { col: 37, row: 6 },

  { col: 32, row: 8 }, { col: 33, row: 8 }, { col: 34, row: 8 },
  { col: 32, row: 9 }, { col: 33, row: 9 }, { col: 34, row: 9 },
  { col: 32, row: 10 }, { col: 33, row: 10 }, { col: 34, row: 10 },


  { col: 41, row: 7 }, { col: 42, row: 7 }, { col: 43, row: 7 },
  { col: 41, row: 8 }, { col: 42, row: 8 }, { col: 43, row: 8 },
  { col: 41, row: 9 }, { col: 42, row: 9 }, { col: 43, row: 9 }
];

let stage8RunId = 0;
let activeStage8BoxHandle = null;
let activeCleanupFn = null;

function isStage8Valid(runId) {
  return runId === stage8RunId && state.gamePhase === "stage8";
}

function getHouseClusterBounds(houseCoords = STAGE8_HOUSE_COORDS) {
  if (!Array.isArray(houseCoords) || !houseCoords.length) {
    return {
      minCol: 32,
      maxCol: 43,
      minRow: 18,
      maxRow: 23,
      centerCol: 37.5,
      centerRow: 20.5
    };
  }

  let minCol = Infinity;
  let maxCol = -Infinity;
  let minRow = Infinity;
  let maxRow = -Infinity;

  for (const pt of houseCoords) {
    const c = Number(pt.col);
    const r = Number(pt.row);
    if (Number.isFinite(c)) {
      minCol = Math.min(minCol, c);
      maxCol = Math.max(maxCol, c + 1);
    }
    if (Number.isFinite(r)) {
      minRow = Math.min(minRow, r);
      maxRow = Math.max(maxRow, r + 1);
    }
  }

  return {
    minCol,
    maxCol,
    minRow,
    maxRow,
    centerCol: (minCol + maxCol) / 2,
    centerRow: (minRow + maxRow) / 2
  };
}

// Tạo danh sách tọa độ NPC xếp thành vòng tròn bọc trọn bên ngoài cụm nhà
export function buildStage8CircleNpcCoords({
  houseCoords = STAGE8_HOUSE_COORDS,
  count = 16,
  cols = 48,
  rows = 24
} = {}) {
  const bounds = getHouseClusterBounds(houseCoords);
  const halfSpanCol = Math.max(2, (bounds.maxCol - bounds.minCol) / 2);
  const halfSpanRow = Math.max(2, (bounds.maxRow - bounds.minRow) / 2);

  // Bán kính đủ rộng để bọc trọn ngoài cụm House, chừa lối cho nhân vật kích thước lớn
  const radiusX = halfSpanCol + 2.4;
  const radiusY = halfSpanRow + 2.2;

  const coords = [];
  for (let i = 0; i < count; i++) {
    const theta = (i / count) * Math.PI * 2;
    const rawCol = bounds.centerCol + Math.cos(theta) * radiusX;
    const rawRow = bounds.centerRow + Math.sin(theta) * radiusY;

    const col = Number(
      Math.max(1, Math.min(cols - 2, rawCol)).toFixed(2)
    );
    const row = Number(
      Math.max(1, Math.min(rows - 2, rawRow)).toFixed(2)
    );

    coords.push({ col, row });
  }

  return coords;
}

function renderNightOverlay(host) {
  document.getElementById(STAGE8_NIGHT_OVERLAY_ID)?.remove();
  if (!host) return;

  const nightEl = document.createElement("div");
  nightEl.id = STAGE8_NIGHT_OVERLAY_ID;
  Object.assign(nightEl.style, {
    position: "absolute",
    inset: "0",
    pointerEvents: "none",
    zIndex: "14",
    background:
      "radial-gradient(circle at 78% 82%, rgba(16, 38, 68, 0.34) 0%, rgba(8, 20, 44, 0.62) 68%, rgba(5, 13, 30, 0.74) 100%)"
  });

  host.appendChild(nightEl);
}

function renderCenterBonfireGif(host, cols, rows, houseCoords = STAGE8_HOUSE_COORDS) {
  document.getElementById(STAGE8_FIRE_GIF_ID)?.remove();
  if (!host) return;

  const bounds = getHouseClusterBounds(houseCoords);
  const tilePxW = host.clientWidth / cols;
  const tilePxH = host.clientHeight / rows;
  const fireSize = Math.max(40, Math.min(tilePxW, tilePxH) * 2.1);

  const gifEl = document.createElement("img");
  gifEl.id = STAGE8_FIRE_GIF_ID;
  gifEl.src = BONFIRE_GIF_SRC;
  gifEl.alt = "Ánh lửa bập bùng giữa đêm hội";
  Object.assign(gifEl.style, {
    position: "absolute",
    left: `${(bounds.centerCol / cols) * 100}%`,
    top: `${(bounds.centerRow / rows) * 100}%`,
    width: `${fireSize}px`,
    height: `${fireSize}px`,
    objectFit: "contain",
    transform: "translate(-50%, -50%)",
    pointerEvents: "none",
    zIndex: "18",
    filter: "drop-shadow(0 0 12px rgba(255, 175, 65, 0.85))"
  });

  host.appendChild(gifEl);
}

export function spawnStage8CircleCharacters(
  coords = buildStage8CircleNpcCoords(),
  {
    host = getMapHost(STAGE8_FRAME_ID),
    cols = 48,
    rows = 24,
    houseCoords = STAGE8_HOUSE_COORDS
  } = {}
) {
  if (!state.character || !host) return;

  clearVillageCrowd(STAGE8_CROWD_ID);
  if (!Array.isArray(coords) || !coords.length) return;

  const bounds = getHouseClusterBounds(houseCoords);
  const crowdEl = document.createElement("div");
  crowdEl.id = STAGE8_CROWD_ID;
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

    // Hướng mặt về phía trung tâm cụm nhà / đống lửa
    const flip =
      typeof pt.flip === "boolean"
        ? pt.flip
        : bounds.centerCol < clampedCol;
    const sx = flip ? -1 : 1;

    const npc = state.character.cloneNode(true);
    npc.removeAttribute("id");
    npc.classList.add("village-npc-clone", "stage8-npc-clone");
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
    npc.style.zIndex = String(15 + Math.round(clampedRow));

    crowdEl.appendChild(npc);
  });
}

function playStage8DanceVideo(runId) {
  return new Promise((resolve) => {
    document.getElementById(STAGE8_VIDEO_OVERLAY_ID)?.remove();

    if (!isStage8Valid(runId)) {
      resolve();
      return;
    }

    const host =
      document.getElementById(STAGE8_FRAME_ID) ||
      document.getElementById("stage8") ||
      document.body;

    const overlay = document.createElement("div");
    overlay.id = STAGE8_VIDEO_OVERLAY_ID;
    Object.assign(overlay.style, {
      position: "fixed",
      inset: "0",
      zIndex: "140",
      background: "rgba(6, 14, 28, 0.86)",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: "12px",
      padding: "16px",
      fontFamily: '"Courier New", Courier, monospace',
      color: "#fff8e7",
      userSelect: "none"
    });

    const topBar = document.createElement("div");
    Object.assign(topBar.style, {
      width: `min(${STAGE8_DANCE_VIDEO.width}px, 92vw)`,
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: "8px"
    });

    const titleEl = document.createElement("div");
    titleEl.textContent = STAGE8_DANCE_VIDEO.title;
    Object.assign(titleEl.style, {
      fontSize: "15px",
      fontWeight: "700",
      color: "#ffd97d"
    });

    const skipBtn = document.createElement("button");
    skipBtn.type = "button";
    skipBtn.textContent = "Skip >>";
    Object.assign(skipBtn.style, {
      padding: "6px 12px",
      borderRadius: "6px",
      border: "1px solid rgba(255, 255, 255, 0.45)",
      background: "rgba(255, 255, 255, 0.22)",
      color: "rgba(255, 255, 255, 0.92)",
      fontFamily: "inherit",
      fontSize: "12px",
      fontWeight: "700",
      cursor: "pointer"
    });

    const iframe = document.createElement("iframe");
    iframe.width = String(STAGE8_DANCE_VIDEO.width);
    iframe.height = String(STAGE8_DANCE_VIDEO.height);
    iframe.src = STAGE8_DANCE_VIDEO.src;
    iframe.title = STAGE8_DANCE_VIDEO.title;
    iframe.allow = STAGE8_DANCE_VIDEO.allow;
    iframe.allowFullscreen = true;
    iframe.setAttribute("allowfullscreen", "true");
    iframe.setAttribute("frameborder", "0");
    Object.assign(iframe.style, {
      border: "2px solid rgba(255, 217, 125, 0.45)",
      borderRadius: "10px",
      maxWidth: "92vw",
      maxHeight: "78vh",
      background: "#000"
    });

    let settled = false;
    const closeVideo = () => {
      if (settled) return;
      settled = true;
      if (activeCleanupFn === closeVideo) {
        activeCleanupFn = null;
      }
      iframe.src = "about:blank";
      overlay.remove();
      resolve();
    };

    activeCleanupFn = closeVideo;
    skipBtn.addEventListener("click", closeVideo);

    topBar.append(titleEl, skipBtn);
    overlay.append(topBar, iframe);
    (host.parentElement || document.body).appendChild(overlay);
  });
}

export function resetStage8State() {
  stage8RunId += 1;
  activeStage8BoxHandle?.close();
  activeStage8BoxHandle = null;

  if (typeof activeCleanupFn === "function") {
    activeCleanupFn();
  }

  clearVillageCrowd(STAGE8_CROWD_ID);
  document.getElementById(STAGE8_NIGHT_OVERLAY_ID)?.remove();
  document.getElementById(STAGE8_FIRE_GIF_ID)?.remove();
  document.getElementById(STAGE8_VIDEO_OVERLAY_ID)?.remove();
}

export async function PlayStage8(onComplete = null, options = {}) {
  const {
    startCol = 24,
    startRow = 12,
    houseCoords = STAGE8_HOUSE_COORDS,
    npcCount = 16,
    showCharacter = false
  } =
    options && typeof options === "object" && !("target" in options)
      ? options
      : {};

  resetStage8State();
  const runId = stage8RunId;
  const isValid = () => isStage8Valid(runId);

  const ok = await buildStageWorld({
    stageKey: "stage8",
    frameId: STAGE8_FRAME_ID,
    canvasId: STAGE8_CANVAS_ID,
    crowdId: STAGE8_CROWD_ID,
    spawnCrops: false,
    spawnBuffalos: false,
    runIntro: false,
    startCol,
    startRow,
    showCharacter,
    isStale: () => !isValid()
  });

  if (!ok || !isValid()) return false;

  const host = getMapHost(STAGE8_FRAME_ID);
  const { cols, rows } = getMapGridSize(null);

  renderNightOverlay(host);
  renderCenterBonfireGif(host, cols, rows, houseCoords);

  const circleCoords = buildStage8CircleNpcCoords({
    houseCoords,
    count: npcCount,
    cols,
    rows
  });
  spawnStage8CircleCharacters(circleCoords, {
    host,
    cols,
    rows,
    houseCoords
  });
  if (!isValid()) return false;

  const boxContainer = host || document.body;
  const boxHandle = renderBoxes({
    host: boxContainer,
    lines: [STAGE8_STORY_LINE],
    style: "wood",
    position: "top-left",
    mode: "click",
    isValid
  });
  activeStage8BoxHandle = boxHandle;

  requestAnimationFrame(() => {
    const candidates = [...boxContainer.querySelectorAll("div")].filter((el) =>
      el.textContent?.includes(STAGE8_STORY_LINE.slice(0, 20))
    );
    const targetBox = candidates[candidates.length - 1];
    if (!targetBox || boxContainer.querySelector(".stage8-ruou-beside")) return;

    const boxRect = targetBox.getBoundingClientRect();
    const hostRect = boxContainer.getBoundingClientRect();

    const img = document.createElement("img");
    img.src = RUOU_IMG_SRC;
    img.alt = "Rượu cần";
    img.className = "stage8-ruou-beside";
    Object.assign(img.style, {
      position: "absolute",
      left: `${boxRect.right - hostRect.left + 10}px`,
      top: `${boxRect.top - hostRect.top + boxRect.height / 2}px`,
      transform: "translateY(-50%)",
      width: "128px",
      height: "128px",
      objectFit: "contain",
      pointerEvents: "none",
      zIndex: "35"
    });

    boxContainer.appendChild(img);
  });

  await boxHandle.promise;
  boxContainer.querySelectorAll(".stage8-ruou-beside").forEach((el) => el.remove());
  if (activeStage8BoxHandle === boxHandle) {
    activeStage8BoxHandle = null;
  }

  if (!isValid()) return false;

  await playStage8DanceVideo(runId);
  if (!isValid()) return false;

  if (typeof onComplete === "function") {
    onComplete();
  }

  return true;
}
