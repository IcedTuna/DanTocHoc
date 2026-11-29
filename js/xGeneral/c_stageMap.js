// xGeneral/stageMap.js
import { SPRITE_CFG, state } from "../state.js";
import { TilemapStage } from "../mapGenerate/map_renderer.js";
import { getIdleFrameInfo } from "./b_helpers.js";

let tilemapStage = null;
let loadedMaps = [];
let blockedClusterSet = new Set();
let walkableClusterSet = new Set();
let walkableDefault = true;

let activeConfig = {
  stageKey: "stage4",
  frameId: "stage4-map-frame",
  canvasId: "stage4-map-canvas",
  cropContainerId: "village-crops",
  crowdId: "village-npc-crowd",
  defaultCols: 48,
  defaultRows: 24,
  blockedTiles: new Set(),
  blockingEnabled: true
};

// Toàn bộ URL map gắn trực tiếp vào stageMap.js
export const BASE_MAP_URLS = [
  new URL("../mapGenerate/map/Nền Cỏ.json", import.meta.url).href,
  new URL("../mapGenerate/map/Sông.json", import.meta.url).href,
  new URL("../mapGenerate/map/Câyy.json", import.meta.url).href
];

export const MAIN_CANAL_MAP_URL = new URL(
  "../mapGenerate/map/Kênh.json",
  import.meta.url
).href;
export const RUONG_MAP_URL = new URL(
  "../mapGenerate/map/Ruộng.json",
  import.meta.url
).href;
export const EXTRA_MAP_URLS = [
  MAIN_CANAL_MAP_URL,
  new URL("../mapGenerate/map/Cầu2.json", import.meta.url).href,
  new URL("../mapGenerate/map/Nhiều Nhà.json", import.meta.url).href
];

// Tọa độ NPC mặc định (có thể truyền đè theo từng stage)
export const DEFAULT_RUONG_NPCS = [
  { col: 6, row: 4, flip: false, walkable: false },
  { col: 11, row: 7, flip: true, walkable: false },
  { col: 20, row: 5, flip: false, walkable: false },
  { col: 24, row: 6, flip: true, walkable: false },
  { col: 12, row: 18, flip: false, walkable: false },
  { col: 20, row: 18, flip: true, walkable: false },
  { col: 29, row: 19, flip: false, walkable: false },
  { col: 41, row: 20, flip: true, walkable: false }
];
export const DEFAULT_CANAL_NPCS = [
  { col: 9, row: 4, flip: false },
  { col: 26, row: 4, flip: true },
  { col: 9, row: 7, flip: false },
  { col: 26, row: 7, flip: true },
  { col: 13, row: 20, flip: false },
  { col: 39, row: 20, flip: true },
  { col: 13, row: 21, flip: false },
  { col: 39, row: 21, flip: true }
];
export const DEFAULT_RICE_COORDS = [
  { col: 3, row: 4 }, { col: 7, row: 4 }, { col: 5, row: 7 }, { col: 9, row: 8 },
  { col: 15, row: 5 }, { col: 21, row: 5 }, { col: 17, row: 8 }, { col: 21, row: 8 },
  { col: 8, row: 17 }, { col: 6, row: 20 }, { col: 11, row: 19 },
  { col: 15, row: 16 }, { col: 23, row: 17 }, { col: 17, row: 19 }, { col: 27, row: 17 }, { col: 23, row: 21 },
  { col: 31, row: 18 }, { col: 35, row: 18 }, { col: 39, row: 19 }, { col: 43, row: 19 },
  { col: 35, row: 22 }, { col: 41, row: 22 }
];
export const DEFAULT_BUFFALO_COORDS = [
  { col: 1, row: 1 },
  { col: 9, row: 1 },
  { col: 3, row: 10 },
  { col: 19, row: 11 },
  { col: 19, row: 16 },
  { col: 9, row: 22 },
  { col: 46, row: 21 }
];
export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
export async function fetchJsonSafe(url) {
  try {
    const res = await fetch(url);
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}
export function setMapNpcBlocking(enabled) {
  activeConfig.blockingEnabled = Boolean(enabled);
}
export function getMapFrame(frameId = activeConfig.frameId) {
  return document.getElementById(frameId);
}
export function getMapHost(frameId = activeConfig.frameId) {
  return getMapFrame(frameId) || state.stage;
}
export function getTilemapStage() {
  return tilemapStage;
}
export function getLoadedMaps() {
  return loadedMaps;
}
export function registerLoadedMap(mapData) {
  if (!mapData) return;
  loadedMaps.push(mapData);
}
export function getMapGridSize(mapData, fallbackStage = tilemapStage) {
  const cols =
    mapData?.cols ||
    mapData?.layers?.[0]?.grid?.[0]?.length ||
    loadedMaps[0]?.cols ||
    fallbackStage?.mapData?.cols ||
    activeConfig.defaultCols;

  const rows =
    mapData?.rows ||
    mapData?.layers?.[0]?.grid?.length ||
    loadedMaps[0]?.rows ||
    fallbackStage?.mapData?.rows ||
    activeConfig.defaultRows;

  return { cols, rows };
}
export function collectMapTiles(mapData, preferMargin = 2) {
  if (!mapData) return [];
  const { cols, rows } = getMapGridSize(mapData);
  const coords = [];

  for (const layer of mapData.layers ?? []) {
    if (layer.visible === false || !Array.isArray(layer.grid)) continue;
    layer.grid.forEach((rowArr, r) => {
      if (!Array.isArray(rowArr)) return;
      rowArr.forEach((cell, c) => {
        if (cell) coords.push({ col: c, row: r, cols, rows });
      });
    });
  }

  if (!coords.length) return [];

  const inside = coords.filter(
    ({ col, row }) =>
      col >= preferMargin &&
      col < cols - preferMargin &&
      row >= preferMargin &&
      row < rows - preferMargin
  );

  return inside.length ? inside : coords;
}
export function pickRandomMapTile(mapData, preferMargin = 2) {
  const list = collectMapTiles(mapData, preferMargin);
  return list.length ? list[Math.floor(Math.random() * list.length)] : null;
}
function buildWalkableRules(clustersJson) {
  const w = clustersJson?.walkable || {};
  walkableDefault = typeof w.default === "boolean" ? w.default : true;
  blockedClusterSet = new Set(Array.isArray(w.blockedClusters) ? w.blockedClusters : []);
  walkableClusterSet = new Set(Array.isArray(w.walkableClusters) ? w.walkableClusters : []);
}
export function isClusterWalkable(clusterName) {
  if (!clusterName) return walkableDefault;
  if (blockedClusterSet.has(clusterName)) return false;
  if (walkableClusterSet.has(clusterName)) return true;
  return walkableDefault;
}
function getClusterAt(layer, col, row) {
  if (!layer || layer.visible === false) return null;
  const grid = layer.grid;
  if (!Array.isArray(grid)) return null;

  const rowArr = grid[row];
  if (!Array.isArray(rowArr)) return null;

  const cell = rowArr[col];
  if (!cell || typeof cell !== "object") return null;

  return cell.cluster || null;
}
export function fitMapFrame({
  step = 16,
  frameId = activeConfig.frameId,
  canvasId = activeConfig.canvasId
} = {}) {
  const frame = document.getElementById(frameId);
  const canvas = document.getElementById(canvasId);
  if (!frame || !canvas) return { width: 0, height: 0 };

  const maxW = window.innerWidth;
  const maxH = window.innerHeight;

  let targetH = Math.min(maxH, Math.floor(maxW / 2));
  targetH = Math.max(step * 4, Math.floor(targetH / step) * step);
  const targetW = targetH * 2;

  frame.style.width = `${targetW}px`;
  frame.style.height = `${targetH}px`;

  return { width: targetW, height: targetH };
}
export async function initStageMap({
  frameId = activeConfig.frameId,
  canvasId = activeConfig.canvasId,
  clustersUrl = new URL("../mapGenerate/json/terrain_clusters.json", import.meta.url).href,
  mapUrls = BASE_MAP_URLS,
  tilesBasePath = new URL("../mapGenerate/tiles_16x16", import.meta.url).href,
  blockedTiles = new Set(),
  blockingEnabled = true
} = {}) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return null;

  activeConfig = {
    ...activeConfig,
    frameId,
    canvasId,
    blockedTiles,
    blockingEnabled
  };

  fitMapFrame({ step: 16, frameId, canvasId });

  if (!tilemapStage) {
    const resolvedClustersUrl = new URL(clustersUrl, import.meta.url).href;
    const res = await fetch(resolvedClustersUrl);
    if (!res.ok) {
      throw new Error(`Không tải được clusters (${res.status}): ${resolvedClustersUrl}`);
    }
    const clustersJson = await res.json();
    buildWalkableRules(clustersJson);
    const clustersMap = clustersJson.clusters || clustersJson;
    const resolvedTilesPath = new URL(tilesBasePath, import.meta.url).href;
    tilemapStage = new TilemapStage(canvas, clustersMap, resolvedTilesPath);
  } else if (tilemapStage.canvas !== canvas) {
    tilemapStage.canvas = canvas;
    tilemapStage.ctx = canvas.getContext("2d");
  }

  const nextMaps = [];
  for (const url of mapUrls) {
    const resolvedUrl = new URL(url, import.meta.url).href;
    const r = await fetch(resolvedUrl);
    if (!r.ok) {
      console.warn(`Bỏ qua map layer lỗi (${r.status}): ${resolvedUrl}`);
      continue;
    }
    nextMaps.push(await r.json());
  }

  loadedMaps = nextMaps;
  await tilemapStage.renderAll(loadedMaps);
  return tilemapStage;
}
export function appendMapLayer(mapData) {
  if (!tilemapStage || !mapData) return;
  loadedMaps.push(mapData);
  return tilemapStage.appendMap(mapData);
}
export function isMapTileWalkable(col, row) {
  if (!loadedMaps.length) return true;

  if (activeConfig.blockingEnabled && activeConfig.blockedTiles?.has(`${col},${row}`)) {
    return false;
  }

  for (let mIdx = loadedMaps.length - 1; mIdx >= 0; mIdx--) {
    const mapData = loadedMaps[mIdx];
    const layers = Array.isArray(mapData?.layers) ? mapData.layers : [];

    for (let lIdx = layers.length - 1; lIdx >= 0; lIdx--) {
      const cluster = getClusterAt(layers[lIdx], col, row);
      if (cluster) {
        return isClusterWalkable(cluster);
      }
    }
  }

  return walkableDefault;
}
export function findNearestWalkableTile(startCol, startRow, maxRadius = 15) {
  if (!loadedMaps.length) return { col: startCol, row: startRow };

  const { cols, rows } = getMapGridSize(loadedMaps[0]);
  const clampedCol = Math.max(0, Math.min(cols - 1, Math.floor(startCol)));
  const clampedRow = Math.max(0, Math.min(rows - 1, Math.floor(startRow)));

  if (isMapTileWalkable(clampedCol, clampedRow)) {
    return { col: clampedCol, row: clampedRow };
  }

  const visited = Array.from({ length: rows }, () => Array(cols).fill(false));
  const queue = [{ col: clampedCol, row: clampedRow, dist: 0 }];
  visited[clampedRow][clampedCol] = true;

  const dirs = [
    [0, -1], [0, 1], [-1, 0], [1, 0],
    [-1, -1], [1, -1], [-1, 1], [1, 1]
  ];

  while (queue.length > 0) {
    const curr = queue.shift();
    if (curr.dist >= maxRadius) continue;

    for (const [dc, dr] of dirs) {
      const nc = curr.col + dc;
      const nr = curr.row + dr;
      if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
      if (visited[nr][nc]) continue;

      visited[nr][nc] = true;
      if (isMapTileWalkable(nc, nr)) {
        return { col: nc, row: nr };
      }

      queue.push({ col: nc, row: nr, dist: curr.dist + 1 });
    }
  }

  return { col: clampedCol, row: clampedRow };
}
export function setCharacterAtTile(col, row, frameId = activeConfig.frameId) {
  const frame = getMapFrame(frameId);
  if (!frame || !state.character) return;

  const { cols, rows } = getMapGridSize(loadedMaps[0]);
  const tilePxW = frame.clientWidth / cols;
  const tilePxH = frame.clientHeight / rows;

  state.posX = (col + 0.5) * tilePxW - state.displaySize / 2;
  state.posY = (row -1 + 0.5) * tilePxH - state.displaySize / 2;

  state.character.style.left = `${state.posX}px`;
  state.character.style.top = `${state.posY}px`;
}
export function canMoveMapTo(nextX, nextY, frameWidth, frameHeight) {
  if (!loadedMaps.length) return true;

  const { cols, rows } = getMapGridSize(loadedMaps[0]);
  const tileW = frameWidth / cols;
  const tileH = frameHeight / rows;

  const padX = state.displaySize * 0.22;
  const padY = state.displaySize * 0.22;
  const minCol = Math.max(0, Math.floor((nextX + padX) / tileW));
  const maxCol = Math.min(cols - 1, Math.floor((nextX + state.displaySize - padX) / tileW));
  const minRow = Math.max(0, Math.floor((nextY + padY) / tileH));
  const maxRow = Math.min(rows - 1, Math.floor((nextY + state.displaySize - padY) / tileH));

  for (let r = minRow; r <= maxRow; r++) {
    for (let c = minCol; c <= maxCol; c++) {
      if (!isMapTileWalkable(c, r)) return false;
    }
  }

  return true;
}

const DEFAULT_RICE_IMG_SRC = new URL(
  "../../img/Cây Lúa.png",
  import.meta.url
).href;

export function clearVillageCrowd(crowdId = activeConfig.crowdId) {
  document.getElementById(crowdId)?.remove();
}
export function clearVillageCrops(cropContainerId = activeConfig.cropContainerId) {
  document.getElementById(cropContainerId)?.remove();
}
export function clearVillageBuffalos(containerId = "village-buffalos") {
  document.getElementById(containerId)?.remove();
}
export function spawnVillageNpcCrowd(
  npcList = DEFAULT_RUONG_NPCS,
  {
    host = getMapHost(),
    crowdId = activeConfig.crowdId,
    npcClass = "village-npc-clone",
    cols = 48,
    rows = 24,
    zIndex = 50,
    mode = "stagger", // 'stagger' | 'by-row'
    itemDelay = 75,
    rowDelay = 220,
    instant = false
  } = {}
) {
  if (!state.character || !host) return;

  clearVillageCrowd(crowdId);
  if (!Array.isArray(npcList) || !npcList.length) return;

  const crowdEl = document.createElement("div");
  crowdEl.id = crowdId;
  Object.assign(crowdEl.style, {
    position: "absolute",
    inset: "0",
    pointerEvents: "none",
    zIndex: String(zIndex)
  });
  host.appendChild(crowdEl);

  const computed = getComputedStyle(state.character);
  const { frameNumber } = getIdleFrameInfo();
  const initIdx = Math.max(0, frameNumber - 1);
  const spriteCols = SPRITE_CFG.columns || 4;
  const initBgPos = `-${(initIdx % spriteCols) * state.displaySize}px -${Math.floor(initIdx / spriteCols) * state.displaySize}px`;

  const useByRow = mode === "by-row";
  const tilePxW = host.clientWidth / cols;
  const tilePxH = host.clientHeight / rows;

  const list = useByRow
    ? [...npcList].sort((a, b) => a.row - b.row || a.col - b.col)
    : npcList;

  const uniqueRows = [...new Set(list.map((item) => item.row))];
  const rowOrderMap = new Map(uniqueRows.map((r, idx) => [r, idx]));

  list.forEach((pt, idx) => {
    const npc = state.character.cloneNode(true);
    npc.removeAttribute("id");
    npc.classList.add("village-npc-clone", npcClass);

    npc.dataset.col = String(pt.col);
    npc.dataset.row = String(pt.row);
    if (pt.walkable !== undefined) {
      npc.dataset.walkable = String(pt.walkable !== false);
    }

    const sx = pt.flip ? -1 : 1;
    npc.style.position = "absolute";
    npc.style.width = computed.width;
    npc.style.height = computed.height;
    npc.style.backgroundSize = computed.backgroundSize;
    npc.style.backgroundPosition = computed.backgroundPosition || initBgPos;
    npc.style.display = "block";
    npc.style.zIndex = String(10 + pt.row);

    if (useByRow) {
      const pxX = (pt.col + 0.5) * tilePxW - state.displaySize / 2;
      const pxY = (pt.row + 0.5) * tilePxH - state.displaySize / 2;
      npc.style.left = `${pxX}px`;
      npc.style.top = `${pxY}px`;
      npc.dataset.x = String(pxX);
      npc.dataset.y = String(pxY);
    } else {
      npc.style.left = `${((pt.col + 0.5) / cols) * 100}%`;
      npc.style.top = `${((pt.row + 0.5) / rows) * 100}%`;
    }

    if (instant) {
      npc.style.opacity = "1";
      npc.style.transform = useByRow
        ? `scaleX(${sx}) translateY(0) scale(1)`
        : `translate(-50%, -50%) scaleX(${sx}) scale(1)`;
      crowdEl.appendChild(npc);
      return;
    }

    npc.style.opacity = "0";
    npc.style.transform = useByRow
      ? `scaleX(${sx}) translateY(8px) scale(0.9)`
      : `translate(-50%, calc(-50% + 8px)) scaleX(${sx}) scale(0.88)`;
    npc.style.transition = useByRow
      ? "opacity 360ms ease, transform 360ms cubic-bezier(0.22, 1.35, 0.36, 1)"
      : "opacity 420ms ease, transform 420ms cubic-bezier(0.22, 1.35, 0.36, 1)";
    crowdEl.appendChild(npc);

    const delay = useByRow
      ? (rowOrderMap.get(pt.row) ?? 0) * rowDelay
      : idx * itemDelay;

    setTimeout(() => {
      requestAnimationFrame(() => {
        npc.style.opacity = "1";
        npc.style.transform = useByRow
          ? `scaleX(${sx}) translateY(0) scale(1)`
          : `translate(-50%, -50%) scaleX(${sx}) scale(1)`;
      });
    }, delay);
  });
}
export function spawnVillageCrops({
  host = getMapHost(),
  cropContainerId = activeConfig.cropContainerId,
  coords = DEFAULT_RICE_COORDS,
  cols = 48,
  rows = 24,
  src = DEFAULT_RICE_IMG_SRC,
  alt = "Cây Lúa"
} = {}) {
  if (!host || !Array.isArray(coords) || !coords.length) return;

  clearVillageCrops(cropContainerId);

  const container = document.createElement("div");
  container.id = cropContainerId;
  Object.assign(container.style, {
    position: "absolute",
    inset: "0",
    pointerEvents: "none",
    zIndex: "8"
  });

  const tileW = host.clientWidth / cols;
  const tileH = host.clientHeight / rows;
  const size = Math.max(14, Math.min(tileW, tileH) * 0.9);

  for (const { col, row } of coords) {
    const img = document.createElement("img");
    img.className = "village-crop";
    img.src = src;
    img.alt = alt;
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
    container.appendChild(img);
  }

  host.appendChild(container);
}
export function spawnVillageBuffalos({
  host = getMapHost(),
  containerId = "village-buffalos",
  coords = DEFAULT_BUFFALO_COORDS,
  cols = 48,
  rows = 24,
  src = DEFAULT_RICE_IMG_SRC,
  alt = "Trâu",
  zIndexBase = 9
} = {}) {
  if (!host || !Array.isArray(coords) || !coords.length) return;

  clearVillageBuffalos(containerId);

  const container = document.createElement("div");
  container.id = containerId;
  Object.assign(container.style, {
    position: "absolute",
    inset: "0",
    pointerEvents: "none",
    zIndex: String(zIndexBase)
  });

  const tileW = host.clientWidth / cols;
  const tileH = host.clientHeight / rows;
  // Trâu thường nhỉnh hơn cây lúa một chút để dễ nhận ra trên ruộng
  const size = Math.max(18, Math.min(tileW, tileH) * 1.15);

  for (const { col, row, flip = false } of coords) {
    const img = document.createElement("img");
    img.className = "village-buffalo";
    img.src = src;
    img.alt = alt;
    Object.assign(img.style, {
      position: "absolute",
      left: `${(col + 0.5) * tileW - size / 2}px`,
      top: `${(row + 0.5) * tileH - size / 2}px`,
      width: `${size}px`,
      height: `${size}px`,
      display: "block",
      objectFit: "contain",
      pointerEvents: "none",
      transform: flip ? "scaleX(-1)" : "none",
      zIndex: String(zIndexBase + row)
    });
    container.appendChild(img);
  }

  host.appendChild(container);
}


async function revealMapFromVerticalCenter(mapData, stage, isStale) {
  if (!mapData || !stage || !Array.isArray(mapData.layers)) return;

  const { rows } = getMapGridSize(mapData, stage);
  const midRow = Math.floor(rows / 2);
  const ts = mapData.tileSize || stage.tileSize || 16;
  const tasks = [];

  for (const layer of mapData.layers) {
    if (layer.visible === false || !Array.isArray(layer.grid)) continue;

    for (let row = 0; row < layer.grid.length; row++) {
      const rowArr = layer.grid[row];
      if (!Array.isArray(rowArr)) continue;

      for (let col = 0; col < rowArr.length; col++) {
        const cell = rowArr[col];
        if (!cell) continue;

        let coord = null;
        if (Array.isArray(cell.coord)) {
          coord = cell.coord;
        } else if (cell.cluster && cell.key != null) {
          coord = stage.clustersMap?.[cell.cluster]?.[String(cell.key)] ?? null;
        }
        if (!coord) continue;

        tasks.push({
          row,
          col,
          distFromMid: Math.abs(row - midRow),
          src: stage.getTileSrc(coord),
          dx: col * ts,
          dy: row * ts,
          ts
        });
      }
    }
  }

  tasks.sort((a, b) => {
    if (a.distFromMid !== b.distFromMid) return a.distFromMid - b.distFromMid;
    if (a.row !== b.row) return a.row - b.row;
    return a.col - b.col;
  });

  await Promise.all(
    [...new Set(tasks.map((t) => t.src))].map((src) => stage.loadImage(src))
  );

  const batchSize = 2;
  for (let i = 0; i < tasks.length; i += batchSize) {
    if (isStale()) return;

    const chunk = tasks.slice(i, i + batchSize);
    for (const item of chunk) {
      const img = stage.imageCache.get(item.src);
      if (img) {
        stage.ctx.drawImage(img, item.dx, item.dy, item.ts, item.ts);
      }
    }
    await sleep(16);
  }
}
export async function buildStageWorld({
  stageKey = "stage4",
  frameId = `${stageKey}-map-frame`,
  canvasId = `${stageKey}-map-canvas`,
  cropContainerId = `${stageKey}-crops`,
  buffaloContainerId = `${stageKey}-buffalos`,
  crowdId = `${stageKey}-npc-crowd`,
  baseMapUrls = BASE_MAP_URLS,
  extraMapUrls = EXTRA_MAP_URLS,
  ruongMapUrl = RUONG_MAP_URL,
  ruongNpcs = DEFAULT_RUONG_NPCS,
  canalNpcs = DEFAULT_CANAL_NPCS,
  riceCoords = DEFAULT_RICE_COORDS,
  buffaloCoords = DEFAULT_BUFFALO_COORDS,
  spawnCrops = stageKey !== "stage7",
  spawnBuffalos = stageKey !== "stage7",
  blockedTiles = new Set(),
  blockingEnabled = true,
  runIntro = false,
  startCol = 24,
  startRow = 12,
  showCharacter = true,
  isStale = () => false,
  onIntroStart,
  onCanalStage,
  onBeforeFinish
} = {}) {
  activeConfig = {
    ...activeConfig,
    stageKey,
    frameId,
    canvasId,
    cropContainerId,
    crowdId,
    blockedTiles,
    blockingEnabled
  };

  clearVillageCrowd(crowdId);
  clearVillageCrops(cropContainerId);
  clearVillageBuffalos(buffaloContainerId);

  const stage = await initStageMap({
    frameId,
    canvasId,
    mapUrls: baseMapUrls,
    blockedTiles,
    blockingEnabled
  });
  if (!stage || isStale()) return false;

  const host = getMapHost(frameId);
  const { cols, rows } = getMapGridSize(null, stage);

  if (runIntro && typeof onIntroStart === "function") {
    await onIntroStart({ host, stage });
    if (isStale()) return false;
    if (state.character) state.character.style.display = "none";
  }

  const fullLayerUrls = [...extraMapUrls, ...(ruongMapUrl ? [ruongMapUrl] : [])];

  if (!runIntro) {
    const layers = await Promise.all(fullLayerUrls.map((url) => fetchJsonSafe(url)));
    if (isStale()) return false;

    for (const mapData of layers) {
      if (mapData) {
        await appendMapLayer(mapData);
      }
    }
    if (stage.showGrid) stage.drawGrid();

    if (spawnCrops) {
      spawnVillageCrops({ host, cropContainerId, coords: riceCoords, cols, rows });
    }
    if (spawnBuffalos) {
      spawnVillageBuffalos({ host, containerId: buffaloContainerId, coords: buffaloCoords, cols, rows });
    }
    spawnVillageNpcCrowd(ruongNpcs, {
      host,
      crowdId,
      npcClass: `${stageKey}-npc-clone`,
      cols,
      rows,
      instant: true
    });
  } else {
    let mainCanalData = null;

    for (const url of extraMapUrls) {
      if (isStale()) return false;
      const mapData = await fetchJsonSafe(url);
      if (!mapData || isStale()) continue;

      if (url === MAIN_CANAL_MAP_URL || !mainCanalData) {
        mainCanalData = mapData;
      }

      await revealMapFromVerticalCenter(mapData, stage, isStale);
      if (isStale()) return false;
      registerLoadedMap(mapData);
      if (stage.showGrid) stage.drawGrid();
      await sleep(220);
    }

    if (!isStale() && mainCanalData && typeof onCanalStage === "function") {
      await onCanalStage({
        host,
        stage,
        cols,
        rows,
        canalNpcs,
        spawnCanalCrowd: (opts = {}) =>
          spawnVillageNpcCrowd(canalNpcs, {
            host,
            crowdId,
            npcClass: `${stageKey}-npc-clone`,
            cols,
            rows,
            mode: "by-row",
            zIndex: 12,
            ...opts
          })
      });
      if (isStale()) return false;
    }

    if (ruongMapUrl && !isStale()) {
      const ruongData = await fetchJsonSafe(ruongMapUrl);
      if (ruongData && !isStale()) {
        await appendMapLayer(ruongData);
        if (stage.showGrid) stage.drawGrid();

        if (spawnCrops) {
          spawnVillageCrops({ host, cropContainerId, coords: riceCoords, cols, rows });
        }
        if (spawnBuffalos) {
          spawnVillageBuffalos({ host, containerId: buffaloContainerId, coords: buffaloCoords, cols, rows });
        }
        spawnVillageNpcCrowd(ruongNpcs, {
          host,
          crowdId,
          npcClass: `${stageKey}-npc-clone`,
          cols,
          rows,
          instant: false
        });

        if (typeof onBeforeFinish === "function") {
          await onBeforeFinish({ host, stage });
          if (isStale()) return false;
        }
      }
    }
  }

  if (isStale()) return false;

  const safeTile = findNearestWalkableTile(startCol, startRow);
  setCharacterAtTile(safeTile.col, safeTile.row, frameId);
  state.facingLeft = false;
  if (state.character) {
    state.character.style.transform = "scaleX(1)";
    state.character.style.position = "absolute";
    state.character.style.zIndex = "30";
    state.character.style.display = showCharacter ? "block" : "none";
  }

  return true;
}