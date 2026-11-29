// stage4/stage4_outro.js
import { state, SPRITE_CFG } from "../state.js";
import {
  getTilemapStage,
  findNearestWalkableTile,
  getMapHost,
  getMapGridSize,
  collectMapTiles,
  fetchJsonSafe
} from "../xGeneral/c_stageMap.js";
import { renderBoxes } from "../xGeneral/d_boxRenderer.js";

export const NHA_OUTRO_MAP_URL = new URL(
  "../mapGenerate/map/Nhiều Nhà.json",
  import.meta.url
).href;

const FALLBACK_NPC_COORDS = [
  { col: 6, row: 4, flip: false },
  { col: 11, row: 7, flip: true },
  { col: 20, row: 5, flip: false },
  { col: 24, row: 6, flip: true },
  { col: 12, row: 18, flip: false },
  { col: 20, row: 18, flip: true },
  { col: 29, row: 19, flip: false },
  { col: 41, row: 20, flip: true }
];

let rainDelayTimer = null;
let rainAnimFrameId = null;
let activeRainNarrationHandle = null;

function clearFinishedOutroNpcs() {
  const crowd = document.getElementById("stage4-npc-crowd");
  if (!crowd) return;

  crowd.querySelectorAll(".stage4-npc-clone").forEach((el) => {
    if (el.dataset.moving === "0") {
      el.remove();
    }
  });

  if (!crowd.childElementCount) {
    crowd.remove();
  }
}

async function playRainNarrationGroup(host, groupName = "rain", isValid) {
  if (!host) return;

  activeRainNarrationHandle?.close();
  const handle = renderBoxes({
    host,
    groupKey: `stage4-${groupName}`,
    style: "dark",
    position: "top-center",
    mode: "time",
    duration: 2600,
    gap: 450,
    isValid: () => isValid() && state.gamePhase === "stage4"
  });
  activeRainNarrationHandle = handle;

  await handle.promise;
  if (activeRainNarrationHandle === handle) {
    activeRainNarrationHandle = null;
  }
}

function renderRainOverlay(host) {
  if (rainAnimFrameId) {
    cancelAnimationFrame(rainAnimFrameId);
    rainAnimFrameId = null;
  }
  document.getElementById("stage4-rain-layer")?.remove();

  const wrap = document.createElement("div");
  wrap.id = "stage4-rain-layer";
  Object.assign(wrap.style, {
    position: "absolute",
    inset: "0",
    background: "rgba(10, 14, 24, 0.42)",
    pointerEvents: "none",
    zIndex: "55",
    overflow: "hidden"
  });

  const canvas = document.createElement("canvas");
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.style.display = "block";
  wrap.appendChild(canvas);
  host.appendChild(wrap);

  const syncSize = () => {
    canvas.width = host.clientWidth || 800;
    canvas.height = host.clientHeight || 450;
  };
  syncSize();

  const dropCount = Math.min(180, Math.max(70, Math.floor((canvas.width * canvas.height) / 6500)));
  const slantX = -0.32;
  const drops = Array.from({ length: dropCount }, () => ({
    x: Math.random() * (canvas.width + 200),
    y: Math.random() * canvas.height,
    len: 12 + Math.random() * 14,
    speed: 440 + Math.random() * 260,
    alpha: 0.25 + Math.random() * 0.4
  }));

  const ctx = canvas.getContext("2d");
  let lastTs = performance.now();

  const stepRain = (now) => {
    if (!document.getElementById("stage4-rain-layer")) return;
    if (canvas.width !== host.clientWidth || canvas.height !== host.clientHeight) {
      syncSize();
    }
    const dt = Math.min(50, now - lastTs) / 1000;
    lastTs = now;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineWidth = 1.4;
    ctx.lineCap = "round";

    for (const d of drops) {
      d.y += d.speed * dt;
      d.x += d.speed * slantX * dt;
      if (d.y > canvas.height + 30 || d.x < -40) {
        d.x = Math.random() * (canvas.width + 160);
        d.y = -20 - Math.random() * 40;
      }
      ctx.strokeStyle = `rgba(195, 220, 255, ${d.alpha})`;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x + d.len * slantX * 1.8, d.y + d.len);
      ctx.stroke();
    }

    rainAnimFrameId = requestAnimationFrame(stepRain);
  };

  rainAnimFrameId = requestAnimationFrame(stepRain);
}

function fadeOutNpc(npcEl, isValid, durationMs = 450) {
  return new Promise((done) => {
    if (!npcEl || !npcEl.isConnected) return done();

    npcEl.dataset.moving = "0";
    npcEl.style.transition = `opacity ${durationMs}ms ease`;
    void npcEl.offsetWidth;
    npcEl.style.opacity = "0";

    const timer = setTimeout(() => {
      cleanup();
      done();
    }, durationMs);

    const guard = setInterval(() => {
      if (!isValid() || state.gamePhase !== "stage4" || !npcEl.isConnected) {
        cleanup();
        done();
      }
    }, 50);

    function cleanup() {
      clearTimeout(timer);
      clearInterval(guard);
    }
  });
}

function spawnAndMoveNpcsToHouse(houseMapData, isValid) {
  return new Promise((resolve) => {
    const host = getMapHost("stage4-map-frame");
    const oldCrowd = document.getElementById("stage4-npc-crowd");
    if (!host || !state.character || !houseMapData) return resolve();

    const targets = collectMapTiles(houseMapData, 2);
    if (!targets.length) return resolve();

    const oldNpcs = [...(oldCrowd?.querySelectorAll(".stage4-npc-clone") || [])];
    const spawnCoords = oldNpcs.length
      ? oldNpcs.map((el) => ({
          col: Number.isFinite(parseFloat(el.dataset.col)) ? parseFloat(el.dataset.col) : 0,
          row: Number.isFinite(parseFloat(el.dataset.row)) ? parseFloat(el.dataset.row) : 0,
          flip: el.dataset.flip === "1"
        }))
      : FALLBACK_NPC_COORDS;

    oldCrowd?.remove();

    const { cols: gridCols, rows: gridRows } = getMapGridSize(null, getTilemapStage());
    const npcTileW = host.clientWidth / gridCols;
    const npcTileH = host.clientHeight / gridRows;

    const { cols: targetCols, rows: targetRows } = targets[0];
    const targetTileW = host.clientWidth / targetCols;
    const targetTileH = host.clientHeight / targetRows;

    const size = state.displaySize || SPRITE_CFG.frameSize * (state.onScale || 2);
    const computed = getComputedStyle(state.character);

    const newCrowd = document.createElement("div");
    newCrowd.id = "stage4-npc-crowd";
    Object.assign(newCrowd.style, {
      position: "absolute",
      inset: "0",
      pointerEvents: "none",
      zIndex: "50"
    });

    const frag = document.createDocumentFragment();
    const movers = spawnCoords.map((pt, idx) => {
      const npcEl = state.character.cloneNode(true);
      npcEl.removeAttribute("id");
      npcEl.classList.add("stage4-npc-clone", "stage4-house-npc");

      const startX = (pt.col + 0.5) * npcTileW - size / 2;
      const startY = (pt.row + 0.5) * npcTileH - size / 2;
      const initFlipX = pt.flip ? -1 : 1;

      npcEl.dataset.col = String(pt.col);
      npcEl.dataset.row = String(pt.row);
      npcEl.dataset.moving = "1";

      npcEl.style.position = "absolute";
      npcEl.style.left = `${startX}px`;
      npcEl.style.top = `${startY}px`;
      npcEl.style.width = computed.width;
      npcEl.style.height = computed.height;
      npcEl.style.backgroundSize = computed.backgroundSize;
      npcEl.style.backgroundPosition = computed.backgroundPosition;
      npcEl.style.display = "block";
      npcEl.style.opacity = "1";
      npcEl.style.transition = "none";
      npcEl.style.transform = `translate(0, 0) scaleX(${initFlipX}) scale(1)`;
      npcEl.style.zIndex = String(10 + Math.round(pt.row) + idx);

      frag.appendChild(npcEl);

      const rawPt = targets[Math.floor(Math.random() * targets.length)];
      const safePt = findNearestWalkableTile(rawPt.col, rawPt.row, 6);
      const goalX = (safePt.col + 0.5) * targetTileW - size / 2;
      const goalY = (safePt.row + 0.5) * targetTileH - size / 2;

      return { npcEl, initX: startX, initY: startY, goalX, goalY, safePt };
    });

    newCrowd.appendChild(frag);
    host.appendChild(newCrowd);

    const tasks = movers.map(({ npcEl, initX, initY, goalX, goalY, safePt }) => {
      let curX = initX;
      let curY = initY;
      let stuckMs = 0;
      let lastTs = performance.now();

      return new Promise((done) => {
        const tickNpc = (now) => {
          if (!isValid() || state.gamePhase !== "stage4") {
            npcEl.dataset.moving = "0";
            return done();
          }

          const dt = Math.min(50, now - lastTs);
          lastTs = now;

          const dx = goalX - curX;
          const dy = goalY - curY;
          const dist = Math.hypot(dx, dy);

          if (dist <= 4) {
            curX = goalX;
            curY = goalY;
            npcEl.dataset.col = String(safePt.col);
            npcEl.dataset.row = String(safePt.row);
            npcEl.dataset.moving = "0";
            npcEl.style.left = `${curX}px`;
            npcEl.style.top = `${curY}px`;
            return fadeOutNpc(npcEl, isValid).then(done);
          }

          const speed = (SPRITE_CFG.speed || 120) * 0.95;
          const step = Math.min(dist, (speed * dt) / 1000);
          const vx = (dx / dist) * step;
          const vy = (dy / dist) * step;

          const flipX = vx < -0.05 ? -1 : 1;
          const candX = Math.max(0, Math.min(curX + vx, host.clientWidth - size));
          const candY = Math.max(0, Math.min(curY + vy, host.clientHeight - size));

          if (Math.abs(candX - curX) > 0.01 || Math.abs(candY - curY) > 0.01) {
            curX = candX;
            curY = candY;
            stuckMs = 0;
          } else {
            stuckMs += dt;
            if (stuckMs >= 180) {
              curX = goalX;
              curY = goalY;
              npcEl.dataset.col = String(safePt.col);
              npcEl.dataset.row = String(safePt.row);
              npcEl.dataset.moving = "0";
              stuckMs = 0;
              return fadeOutNpc(npcEl, isValid).then(done);
            }
          }

          npcEl.style.left = `${curX}px`;
          npcEl.style.top = `${curY}px`;
          npcEl.style.transform = `translate(0, 0) scaleX(${flipX}) scale(1)`;

          requestAnimationFrame(tickNpc);
        };

        requestAnimationFrame(tickNpc);
      });
    });

    Promise.all(tasks).then(resolve);
  });
}

export function PlayStage4Outro({ isValid, onLockMovement, onUnlockMovement, onRainStarted }) {
  if (rainDelayTimer) {
    clearTimeout(rainDelayTimer);
    rainDelayTimer = null;
  }

  return new Promise((resolve) => {
    rainDelayTimer = setTimeout(async () => {
      if (!isValid()) return resolve();

      onRainStarted?.();
      onLockMovement?.();

      const host = getMapHost("stage4-map-frame");
      if (host) renderRainOverlay(host);

      if (state.character) {
        state.character.style.display = "none";
      }

      const narrationPromise = host
        ? playRainNarrationGroup(host, "rain", isValid)
        : Promise.resolve();

      const nhaData = await fetchJsonSafe(NHA_OUTRO_MAP_URL);
      if (!isValid()) return resolve();

      const npcPromise = spawnAndMoveNpcsToHouse(nhaData, isValid);

      await Promise.all([narrationPromise, npcPromise]);
      if (!isValid()) return resolve();
      clearFinishedOutroNpcs();
      onUnlockMovement?.();
      resolve();
    }, 500);
  });
}

export function cleanupStage4Outro() {
  activeRainNarrationHandle?.close();
  activeRainNarrationHandle = null;

  if (rainDelayTimer) {
    clearTimeout(rainDelayTimer);
    rainDelayTimer = null;
  }
  if (rainAnimFrameId) {
    cancelAnimationFrame(rainAnimFrameId);
    rainAnimFrameId = null;
  }
  document.getElementById("stage4-rain-layer")?.remove();
  document.getElementById("stage4-npc-crowd")?.remove();
}