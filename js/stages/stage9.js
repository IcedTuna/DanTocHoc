// js/stage9_scene.js
import { SPRITE_CFG, state } from "../state.js";
import {
  getIdleFrameInfo,
  setAnimation,
  updateFacing,
  updatePosition
} from "../xGeneral/b_helpers.js";
import { renderBoxes } from "../xGeneral/d_boxRenderer.js";
import {
  buildStageWorld,
  clearVillageCrowd,
  getMapHost,
  getMapGridSize
} from "../xGeneral/c_stageMap.js";

const STAGE9_FRAME_ID = "stage9-map-frame";
const STAGE9_CANVAS_ID = "stage9-map-canvas";
const STAGE9_CROWD_ID = "stage9-npc-crowd";
const STAGE9_NPC_CLASS = "stage9-npc-clone";
const STAGE9_KHAN_PIEU_ID = "stage9-khan-pieu-overlay";
const STAGE9_OVERLAY_ID = "stage9-semi-overlay";
const STAGE9_FIRE_GIF_ID = "stage9-camp-fire-gif";

export const KHAN_PIEU_IMG_SRC = new URL(
  "../../img/KhanPieu.png",
  import.meta.url
).href;

export const FIRE_GIF_SRC = new URL(
  "../../img/fire.gif",
  import.meta.url
).href;

export const STAGE9_NIGHT_LINE = "Đêm đó bạn đã gặp một cô gái...";

export const STAGE9_WOOD_LINES = [
  'Khi muốn lập gia đình (ngoại hôn dòng họ), bạn phải thông qua ba nhóm thân thuộc (ải nọ, lúng ta, nhị sao), xin sự đồng ý của ông cậu (lúng ta) và vượt qua thử thách làm "rể quản" một năm tại nhà gái.',
  'Sau một năm thử thách, bạn tổ chức "đám cưới lên" để chính thức ở rể từ 8 đến 15 năm (hoặc chọn cướp cô dâu nếu thiếu sính lễ); sau lễ cưới, cô dâu búi tóc ngược lên đỉnh đầu cả đời (lệ tằng cẩu) — một nét văn hóa lâu đời của người dân tộc Thái, và cũng chính là dân tộc của bạn.'
];

// Tâm lửa trại nằm giữa cụm NPC bên phải (mở rộng trên map lớn)
export const STAGE9_FIRE_SPOT = { col: 36.5, row: 12 };

// Hàng ngang chung cho nhân vật chính và NPC đội khăn Piêu
export const STAGE9_SHARED_ROW = 12;

// NPC Khăn Piêu tách đoàn sang trái; các NPC khác giãn rộng, hơi méo mó quanh đống lửa
export const STAGE9_NPC_COORDS = [
  { col: 25.5, row: STAGE9_SHARED_ROW, flip: false, isKhanPieu: true },

  // Cụm NPC giãn rộng, hơi méo mó quanh đống lửa (36.5, 12)
  { col: 34.2, row: 7.4, flip: false, isKhanPieu: false },
  { col: 39.6, row: 6.8, flip: true, isKhanPieu: false },
  { col: 31.4, row: 10.2, flip: false, isKhanPieu: false },
  { col: 42.3, row: 9.6, flip: true, isKhanPieu: false },
  { col: 32.1, row: 14.4, flip: false, isKhanPieu: false },
  { col: 41.8, row: 13.8, flip: true, isKhanPieu: false },
  { col: 35.8, row: 16.9, flip: false, isKhanPieu: false },
  { col: 40.2, row: 17.4, flip: true, isKhanPieu: false }
];

let stage9RunId = 0;
let activeStage9BoxHandle = null;
let stage9WalkRaf = null;

function isStage9Valid(runId) {
  return runId === stage9RunId && state.gamePhase === "stage9";
}

function renderStage9SemiOverlay(host) {
  if (!host) return;
  if (document.getElementById(STAGE9_OVERLAY_ID)) return;

  const overlay = document.createElement("div");
  overlay.id = STAGE9_OVERLAY_ID;
  Object.assign(overlay.style, {
    position: "absolute",
    inset: "0",
    pointerEvents: "none",
    zIndex: "14",
    background: "rgba(8, 16, 32, 0.5)"
  });

  host.appendChild(overlay);
}

function getFireZIndex() {
  return 24;
}

function renderStage9CampFire(host, cols = 48, rows = 24) {
  document.getElementById(STAGE9_FIRE_GIF_ID)?.remove();
  if (!host) return;

  const tilePxW = host.clientWidth / cols;
  const tilePxH = host.clientHeight / rows;
  // Nhân kích thước đống lửa x4 so với mức cơ bản
  const fireSize = Math.max(88, Math.min(tilePxW, tilePxH) * 10);

  const gif = document.createElement("img");
  gif.id = STAGE9_FIRE_GIF_ID;
  gif.src = FIRE_GIF_SRC;
  gif.alt = "Lửa trại";
  Object.assign(gif.style, {
    position: "absolute",
    left: `${((STAGE9_FIRE_SPOT.col + 0.5) / cols) * 100}%`,
    top: `${((STAGE9_FIRE_SPOT.row + 0.5) / rows) * 100}%`,
    width: `${fireSize}px`,
    height: `${fireSize}px`,
    objectFit: "contain",
    transform: "translate(-50%, -50%)",
    pointerEvents: "none",
    zIndex: String(getFireZIndex()),
    filter: "drop-shadow(0 0 16px rgba(255, 165, 50, 0.85))"
  });

  host.appendChild(gif);
}

function clearStage9KhanPieu() {
  document.getElementById(STAGE9_KHAN_PIEU_ID)?.remove();
}

function syncKhanPieuTransform(khanNpc, flip) {
  const khanImg = document.getElementById(STAGE9_KHAN_PIEU_ID);
  if (!khanNpc || !khanImg) return;

  const sx = flip ? 1 : -1;
  khanImg.style.left = khanNpc.style.left;
  khanImg.style.top = khanNpc.style.top;
  khanImg.style.transform = `translate(-50%, -50%) scaleX(${sx})`;
}

function renderStage9KhanPieu(host, cols = 48, rows = 24) {
  clearStage9KhanPieu();
  if (!host) return;

  const anchor =
    STAGE9_NPC_COORDS.find((n) => n.isKhanPieu) || STAGE9_NPC_COORDS[0];
  const baseSize = Math.max(
    40,
    Math.min(host.clientWidth / cols, host.clientHeight / rows) * 1.9
  );
  const imgSize = baseSize * 3.5;

  const fireZ = getFireZIndex();
  const anchorY = anchor.row + 0.5;
  const npcZ = anchorY < STAGE9_FIRE_SPOT.row + 0.5 ? fireZ - 4 : fireZ + 4;
  const initFlip = Boolean(anchor.flip);
  const sx = initFlip ? 1 : -1;

  const img = document.createElement("img");
  img.id = STAGE9_KHAN_PIEU_ID;
  img.src = KHAN_PIEU_IMG_SRC;
  img.alt = "Khăn Piêu";
  Object.assign(img.style, {
    position: "absolute",
    left: `${((anchor.col + 0.5) / cols) * 100}%`,
    top: `${((anchor.row + 0.5) / rows) * 100}%`,
    width: `${imgSize}px`,
    height: `${imgSize}px`,
    objectFit: "contain",
    transform: `translate(-50%, -48%) scaleX(${sx})`,
    pointerEvents: "none",
    zIndex: String(npcZ + 1),
    filter: "drop-shadow(0 4px 10px rgba(0, 0, 0, 0.45))"
  });

  host.appendChild(img);
}

export function spawnStage9RightSideNpcs(
  coords = STAGE9_NPC_COORDS,
  { host = getMapHost(STAGE9_FRAME_ID), cols = 48, rows = 24 } = {}
) {
  if (!state.character || !host) return;

  clearVillageCrowd(STAGE9_CROWD_ID);
  if (!Array.isArray(coords) || !coords.length) return;

  const crowdEl = document.createElement("div");
  crowdEl.id = STAGE9_CROWD_ID;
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
  const stage1LikeSize = SPRITE_CFG.frameSize * 8;
  const size =
    Number.parseFloat(computed.width) || state.displaySize || stage1LikeSize;
  const initBgPos = `-${(initIdx % spriteCols) * size}px -${Math.floor(initIdx / spriteCols) * size}px`;

  const fireZ = getFireZIndex();
  const fireY = STAGE9_FIRE_SPOT.row + 0.5;

  coords.forEach((pt, idx) => {
    const clampedCol = Math.max(0, Math.min(cols, Number(pt.col) || 0));
    const clampedRow = Math.max(0, Math.min(rows, Number(pt.row) || 0));
    const flip = Boolean(pt.flip);
    const sx = flip ? -1 : 1;

    // Tọa độ y bên trên lửa -> zIndex thấp hơn lửa; bên dưới lửa -> zIndex cao hơn lửa
    const npcZ = clampedRow < fireY ? fireZ - 4 : fireZ + 4;

    const npc = state.character.cloneNode(true);
    npc.removeAttribute("id");
    npc.classList.add("village-npc-clone", STAGE9_NPC_CLASS);
    npc.dataset.col = String(clampedCol);
    npc.dataset.row = String(clampedRow);
    npc.dataset.flip = flip ? "1" : "0";
    npc.dataset.index = String(idx);
    npc.dataset.khanPieu = pt.isKhanPieu ? "1" : "0";

    npc.style.position = "absolute";
    npc.style.left = `${((clampedCol + 0.5) / cols) * 100}%`;
    npc.style.top = `${((clampedRow + 0.5) / rows) * 100}%`;
    npc.style.width = `${size}px`;
    npc.style.height = `${size}px`;
    npc.style.backgroundSize =
      computed.backgroundSize || `${spriteCols * size}px auto`;
    npc.style.backgroundPosition = computed.backgroundPosition || initBgPos;
    npc.style.display = "block";
    npc.style.opacity = "1";
    npc.style.transform = `translate(-50%, -50%) scaleX(${sx}) scale(1)`;
    npc.style.zIndex = String(npcZ);

    crowdEl.appendChild(npc);

    if (pt.isKhanPieu) {
      syncKhanPieuTransform(npc, flip);
    }
  });
}

// Chỉ NPC đội khăn Piêu quay đầu về phía nhân vật, khăn cũng lật theo
export function faceKhanPieuNpcTowardCharacter() {
  const crowdEl = document.getElementById(STAGE9_CROWD_ID);
  if (!crowdEl || !state.character) return;

  const khanNpc = crowdEl.querySelector(
    `.${STAGE9_NPC_CLASS}[data-khan-pieu="1"]`
  );
  if (!khanNpc) return;

  const charCenterX = (state.posX || 0) + (state.displaySize || 0) / 2;
  const npcRect = khanNpc.getBoundingClientRect();
  const hostRect = crowdEl.getBoundingClientRect();
  const npcCenterX = npcRect.left - hostRect.left + npcRect.width / 2;

  const shouldFlip = charCenterX < npcCenterX;
  khanNpc.dataset.flip = shouldFlip ? "1" : "0";
  const sx = shouldFlip ? -1 : 1;
  khanNpc.style.transform = `translate(-50%, -50%) scaleX(${sx}) scale(1)`;
  syncKhanPieuTransform(khanNpc, shouldFlip);
}

// Nhân vật đi chậm từ biên trái và dừng ở 30% chiều rộng scene, cùng tọa độ y với NPC khăn Piêu
function walkCharacterToThirtyPercent(host, cols, rows, runId, durationMs = 2400) {
  return new Promise((resolve) => {
    if (!isStage9Valid(runId) || !state.character || !host) {
      resolve();
      return;
    }

    const size = state.displaySize || SPRITE_CFG.frameSize * 8;
    const tilePxH = host.clientHeight / rows;

    const startX = 0;
    const targetX = Math.max(
      startX,
      Math.min(host.clientWidth - size, host.clientWidth * 0.3 - size / 2)
    );
    const sharedY = Math.max(
      0,
      Math.min(
        host.clientHeight - size,
        (STAGE9_SHARED_ROW + 0.5) * tilePxH - size / 2
      )
    );

    state.posX = startX;
    state.posY = sharedY;
    state.facingLeft = false;
    updateFacing();
    updatePosition();
    setAnimation("walk");

    const startTime = performance.now();
    let turned = false;

    const stepWalk = (now) => {
      if (!isStage9Valid(runId)) {
        stage9WalkRaf = null;
        resolve();
        return;
      }

      const progress = Math.min(1, (now - startTime) / durationMs);
      state.posX = startX + (targetX - startX) * progress;
      state.posY = sharedY;
      updatePosition();

      if (!turned && progress >= 0.7) {
        turned = true;
        faceKhanPieuNpcTowardCharacter();
      }

      if (progress < 1) {
        stage9WalkRaf = requestAnimationFrame(stepWalk);
      } else {
        stage9WalkRaf = null;
        faceKhanPieuNpcTowardCharacter();
        setAnimation("idle");
        resolve();
      }
    };

    stage9WalkRaf = requestAnimationFrame(stepWalk);
  });
}

// Xóa object của scene nhưng giữ lại overlay tối
function clearStage9Objects() {
  clearVillageCrowd(STAGE9_CROWD_ID);
  clearStage9KhanPieu();
  document.getElementById(STAGE9_FIRE_GIF_ID)?.remove();
  if (state.character) {
    state.character.style.display = "none";
  }
}

export function resetStage9State() {
  stage9RunId += 1;
  if (stage9WalkRaf !== null) {
    cancelAnimationFrame(stage9WalkRaf);
    stage9WalkRaf = null;
  }
  activeStage9BoxHandle?.close();
  activeStage9BoxHandle = null;
  clearStage9Objects();
}

export async function PlayStage9(onComplete = null, options = {}) {
  const { startCol = 0, startRow = STAGE9_SHARED_ROW } =
    options && typeof options === "object" && !("target" in options)
      ? options
      : {};

  resetStage9State();
  const runId = stage9RunId;
  const isValid = () => isStage9Valid(runId);

  const ok = await buildStageWorld({
    stageKey: "stage9",
    frameId: STAGE9_FRAME_ID,
    canvasId: STAGE9_CANVAS_ID,
    crowdId: STAGE9_CROWD_ID,
    spawnCrops: false,
    spawnBuffalos: false,
    runIntro: false,
    startCol,
    startRow,
    showCharacter: true,
    isStale: () => !isValid()
  });

  if (!ok || !isValid()) return false;

  const host = getMapHost(STAGE9_FRAME_ID);
  const { cols, rows } = getMapGridSize(null);

  renderStage9SemiOverlay(host);

  if (state.character) {
    state.character.style.display = "block";
    state.character.style.zIndex = String(getFireZIndex() + 5);
  }

  renderStage9CampFire(host, cols, rows);
  spawnStage9RightSideNpcs(STAGE9_NPC_COORDS, { host, cols, rows });
  renderStage9KhanPieu(host, cols, rows);

  // Nhân vật đi chậm đến 30% scene -> NPC đội khăn Piêu quay đầu -> hiện "Đêm đó..."
  await walkCharacterToThirtyPercent(host, cols, rows, runId, 2400);
  if (!isValid()) return false;

  const boxContainer = host || document.body;

  const darkBox = renderBoxes({
    host: boxContainer,
    lines: [STAGE9_NIGHT_LINE],
    style: "dark",
    position: "top-center",
    mode: "time",
    duration: 4500,
    isValid
  });
  activeStage9BoxHandle = darkBox;

  await darkBox.promise;
  if (activeStage9BoxHandle === darkBox) {
    activeStage9BoxHandle = null;
  }
  if (!isValid()) return false;

  // Xóa hết object (giữ overlay tối) rồi mở hộp thoại gỗ
  clearStage9Objects();

  const woodBox = renderBoxes({
    host: boxContainer,
    lines: STAGE9_WOOD_LINES,
    style: "wood",
    position: "center",
    mode: "click",
    isValid
  });
  activeStage9BoxHandle = woodBox;

  await woodBox.promise;
  if (activeStage9BoxHandle === woodBox) {
    activeStage9BoxHandle = null;
  }
  if (!isValid()) return false;

  if (typeof onComplete === "function") {
    onComplete();
  }

  return true;
}

