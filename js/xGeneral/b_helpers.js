// xGeneral/b_helpers.js
import { SPRITE_CFG, state, dom } from "../state.js";

// Cấu hình animation nội bộ của hệ thống sprite
const ANIMATIONS = {
  idle: { start: 1, frames: 2, speed: 500 },
  walk: { start: 9, frames: 4, speed: 130 },
  run:  { start: 13, frames: 4, speed: 80 }
};

// Trạng thái khung hình nội bộ của helpers
let currentFrame = 0;
let frameTimer = 0;

export function setScale(newScale) {
  state.onScale = newScale;
  state.displaySize = SPRITE_CFG.frameSize * state.onScale;
}
export function updateFacing() {
  if (!state.character) return;
  state.character.style.transform = state.facingLeft ? "scaleX(-1)" : "scaleX(1)";
}
export function updatePosition() {
  if (!state.character) return;
  state.character.style.left = state.posX + "px";
  state.character.style.top = state.posY + "px";
}
export function updateSprite() {
  if (!state.character) return;
  const anim = ANIMATIONS[state.currentAnimation];
  if (!anim) return;

  const frameNumber = anim.start + currentFrame;
  const index = frameNumber - 1;
  const col = index % SPRITE_CFG.columns;
  const row = Math.floor(index / SPRITE_CFG.columns);

  const x = col * state.displaySize;
  const y = row * state.displaySize;
  state.character.style.backgroundPosition = `-${x}px -${y}px`;
}
export function setAnimation(name) {
  if (state.currentAnimation === name) return;
  state.currentAnimation = name;
  currentFrame = 0;
  frameTimer = 0;
  updateSprite();
}
export function initialize() {
  const baseEl = state.stage || dom.stage2;
  if (!baseEl) return;
  currentFrame = 0;
  frameTimer = 0;
  state.posX = (baseEl.clientWidth - state.displaySize) / 2;
  state.posY = (baseEl.clientHeight - state.displaySize) / 2;
  updatePosition();
  updateSprite();
}

export function animate(deltaTime) {
  const anim = ANIMATIONS[state.currentAnimation];
  if (!anim) return;

  frameTimer += deltaTime;
  if (frameTimer >= anim.speed) {
    frameTimer = 0;
    currentFrame = (currentFrame + 1) % anim.frames;
    updateSprite();
  }
}

export function getIdleFrameInfo() {
  const anim = ANIMATIONS?.idle;
  if (!anim) return { frameNumber: 1, speed: 100 };
  const frameIndex =
    state.currentAnimation === "idle"
      ? currentFrame % anim.frames
      : Math.floor(frameTimer / anim.speed) % anim.frames;
  return {
    frameNumber: anim.start + frameIndex,
    speed: anim.speed
  };
}

export function spawnNativeCrowd(baseX, baseY) {
  const crowdEl = dom.npcCrowd || document.getElementById("npc-crowd");
  const sourceChar = document.getElementById("stage2-character") || state.character;
  if (!crowdEl || !sourceChar) return;

  crowdEl.innerHTML = "";
  const computed = getComputedStyle(sourceChar);

  const offsets = [
    { dx: 28, dy: -8, z: 4 },
    { dx: 48, dy: 6,  z: 6 },
    { dx: 36, dy: 14, z: 7 },
    { dx: 72, dy: -2, z: 5 }
  ];

  offsets.forEach((off, index) => {
    const npc = sourceChar.cloneNode(true);
    npc.removeAttribute("id");
    npc.classList.add("npc-clone");

    npc.style.width = computed.width;
    npc.style.height = computed.height;
    npc.style.backgroundSize = computed.backgroundSize;
    npc.style.display = "block";

    npc.style.left = (baseX + off.dx) + "px";
    npc.style.top = (baseY + off.dy) + "px";
    npc.style.zIndex = off.z;

    // Trạng thái bắt đầu: ẩn và hơi dịch nhẹ sang phải
    npc.style.opacity = "0";
    npc.style.transform = "scaleX(-1) translateX(-10px)";

    crowdEl.appendChild(npc);

    // Kích hoạt fade-in nối đuôi nhau
    setTimeout(() => {
      requestAnimationFrame(() => {
        npc.style.opacity = "1";
        npc.style.transform = "scaleX(-1) translateX(0)";
      });
    }, index * 60);
  });
}