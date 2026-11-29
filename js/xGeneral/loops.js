// ./loops.js
import { dom, SPRITE_CFG, state } from "../state.js";
import {
  animate,
  updatePosition,
  updateFacing,
  spawnNativeCrowd,
  setAnimation,
  getIdleFrameInfo
} from "./b_helpers.js";
import { checkCharacterRegion } from "./a_regionMap.js";
import { canMoveMapTo, getMapFrame } from "./c_stageMap.js";
import {
  bindClickToMove,
  clearClickTarget,
  hasManualKeyInput,
  stepClickToMove
} from "./clickToMove.js";
import {
  isStage4MovingDisabled,
  ensureStage4GameplayInLoop,
  updateStage4QuestProximity
} from "../stage4/stage4_gameplay.js";
import {
  ensureStage5QuestMark,
  updateStage5QuestProximity,
  isStage5QuestDialogOpen,
  showStage5IntroBox,
  closeStage5IntroBox,
  isStage5IntroOpen
} from "../stages/stage5.js";
import { ensureStage6LeftTextbox } from "../stages/stage6.js";
import { stepStage7Cutscene } from "../stage7/stage7_cutscene.js";
import { isStage7MovementLocked, updateStage7GameplayProximity } from "../stage7/stage7_gameplay.js";

function loopLog(loopName, payload) {
  if (!state?.debugClickMove && !(typeof window !== "undefined" && window.__DEBUG_CLICK_MOVE__)) {
    return;
  }
  console.log(`[Loops:${loopName}]`, payload);
}
function getActiveStageContainer(phase) {
  const frameId =
    phase === "stage4"
      ? "stage4-map-frame"
      : phase === "stage7"
        ? "stage7-map-frame"
        : null;
  const mapFrame = frameId ? getMapFrame(frameId) : null;
  if (mapFrame) return mapFrame;

  const phaseEl = document.getElementById(phase);
  if (phaseEl) return phaseEl;

  return state.stage || dom?.stage || null;
}
// Tự gắn listener click/tap-to-move 1 lần cho các stage cho phép di chuyển
bindClickToMove(new Set(["stage2", "stage4", "stage5", "stage7"]));

function updateCrowdAnimation(crowdId, selector, deltaTime) {
  if (!deltaTime) return;
  const crowdEl = document.getElementById(crowdId);
  if (!crowdEl || crowdEl.style.display === "none") return;

  const npcs = crowdEl.querySelectorAll(selector);
  if (!npcs.length) return;

  const { frameNumber } = getIdleFrameInfo();
  const index = Math.max(0, frameNumber - 1);
  const cols = SPRITE_CFG.columns || 4;
  const size = state.displaySize || SPRITE_CFG.frameSize * (state.onScale || 2);
  const bgPos = `-${(index % cols) * size}px -${Math.floor(index / cols) * size}px`;

  npcs.forEach((npc) => {
    npc.style.display = "block";
    npc.style.backgroundPosition = bgPos;
  });
}

export function stage1Loop(timestamp) {
  if (state.gamePhase !== "stage1") return;
  const deltaTime = state.lastTime ? timestamp - state.lastTime : 0;
  state.lastTime = timestamp;
  animate(deltaTime);
  requestAnimationFrame(stage1Loop);
}

export function stage2CutsceneLoop(timestamp) {
  if (state.gamePhase !== "stage2-cutscene") return;
  const rawDelta = state.lastTime ? timestamp - state.lastTime : 0;
  state.lastTime = timestamp;
  const deltaTime = Math.min(rawDelta, 100);
  if (state.isCutsceneMoving) {
    state.posY += (SPRITE_CFG.speed * deltaTime) / 1000;
    if (state.posY >= state.targetY) {
      state.posX = state.targetX;
      state.posY = state.targetY;
      state.isCutsceneMoving = false;

      if (dom.exclamation) {
        dom.exclamation.style.display = "block";
        dom.exclamation.style.animation = "none";
        void dom.exclamation.offsetWidth;
        dom.exclamation.style.animation = "";
      }

      state.isKnockingBack = true;
      state.knockbackTimer = 0;
      state.kbStartX = state.posX;
      state.kbStartY = state.posY;
      state.facingLeft = false;
      updateFacing();

      if (typeof spawnNativeCrowd === "function") {
        spawnNativeCrowd(state.targetX, state.targetY);
      }
    } else {
      const leftOffset = state.displaySize + SPRITE_CFG.buffaloGap;
      if (dom.party) {
        dom.party.style.left = (state.posX - leftOffset) + "px";
        dom.party.style.top = state.posY + "px";
      }
    }
  } else if (state.isKnockingBack) {
    state.knockbackTimer += deltaTime;
    const t = Math.min(state.knockbackTimer / SPRITE_CFG.knockbackDuration, 1);

    state.posX = state.kbStartX - SPRITE_CFG.knockbackDistX * t;
    state.posY = state.kbStartY - Math.sin(Math.PI * t) * SPRITE_CFG.knockbackHeight;

    const leftOffset = state.displaySize + SPRITE_CFG.buffaloGap;
    if (dom.party) {
      dom.party.style.left = (state.posX - leftOffset) + "px";
      dom.party.style.top = state.posY + "px";
    }

    if (t >= 1) {
      state.isKnockingBack = false;
      state.posX = state.kbStartX - SPRITE_CFG.knockbackDistX;
      state.posY = state.kbStartY;
      setAnimation("idle");
      if (dom.textbox2) dom.textbox2.style.display = "block";
      if (dom.tbBtn) dom.tbBtn.style.display = "block";
    }
  }

  animate(deltaTime);
  requestAnimationFrame(stage2CutsceneLoop);
}

export function stage2Loop(timestamp) {
  if (state.gamePhase !== "stage2") return;

  const deltaTime = state.lastTime ? timestamp - state.lastTime : 0;
  state.lastTime = timestamp;

  if (!state.stage) {
    loopLog("stage2Loop", "state.stage bị null/undefined");
    requestAnimationFrame(stage2Loop);
    return;
  }

  const maxW = state.stage.clientWidth;
  const maxH = state.stage.clientHeight;

  let dx = 0;
  let dy = 0;
  if (state.keys.w) dy -= 1;
  if (state.keys.s) dy += 1;
  if (state.keys.a && !state.keys.d) { dx = -1; state.facingLeft = true; }
  if (state.keys.d && !state.keys.a) { dx = 1; state.facingLeft = false; }

  updateFacing();

  if (dx !== 0 || dy !== 0) {
    clearClickTarget("stage2_key");
    if (dom.textbox3) dom.textbox3.style.display = "none";
    const len = Math.hypot(dx, dy);
    dx /= len;
    dy /= len;

    const currentSpeed = state.keys.shift ? SPRITE_CFG.speed * 1.7 : SPRITE_CFG.speed;
    state.posX += (dx * currentSpeed * deltaTime) / 1000;
    state.posY += (dy * currentSpeed * deltaTime) / 1000;

    state.posX = Math.max(0, Math.min(state.posX, maxW - state.displaySize));
    state.posY = Math.max(0, Math.min(state.posY, maxH - state.displaySize));

    updatePosition();
    setAnimation(state.keys.shift ? "run" : "walk");
    checkCharacterRegion();
  } else {
    const movedByClick = stepClickToMove(deltaTime, {
      maxW,
      maxH,
      useCollision: false,
      horizontalOnly: false,
      onStartMove: () => {
        if (dom.textbox3) dom.textbox3.style.display = "none";
      }
    });

    if (movedByClick) {
      checkCharacterRegion();
    } else {
      setAnimation("idle");
    }
  }

  animate(deltaTime);
  requestAnimationFrame(stage2Loop);
}

export function stage4CutsceneLoop(timestamp, onComplete) {
  if (state.gamePhase !== "stage4-cutscene") return;

  const rawDelta = state.lastTime ? timestamp - state.lastTime : 0;
  state.lastTime = timestamp;
  const deltaTime = Math.min(rawDelta, 100);

  if (state.isCutsceneMoving) {
    const dx = state.targetX - state.posX;
    const dy = state.targetY - state.posY;
    const distance = Math.hypot(dx, dy);
    const step = (SPRITE_CFG.speed * deltaTime) / 1000;

    if (distance <= step || distance === 0) {
      state.posX = state.targetX;
      state.posY = state.targetY;
      state.isCutsceneMoving = false;
      updatePosition();
      setAnimation("idle");
      if (typeof onComplete === "function") onComplete();
    } else {
      state.posX += (dx / distance) * step;
      state.posY += (dy / distance) * step;
      updatePosition();
    }
  }

  animate(deltaTime);
  requestAnimationFrame((ts) => stage4CutsceneLoop(ts, onComplete));
}

export function stage4IntroLoop(timestamp) {
  if (state.gamePhase !== "stage4-intro") return;
  const deltaTime = state.lastTime ? timestamp - state.lastTime : 0;
  state.lastTime = timestamp;
  animate(deltaTime);
  requestAnimationFrame(stage4IntroLoop);
}

export function stage4Loop(timestamp) {
  if (state.gamePhase !== "stage4") return;

  const deltaTime = state.lastTime ? timestamp - state.lastTime : 0;
  state.lastTime = timestamp;

  ensureStage4GameplayInLoop();

  const frame = getMapFrame("stage4-map-frame");
  const maxW = frame ? frame.clientWidth : state.stage.clientWidth;
  const maxH = frame ? frame.clientHeight : state.stage.clientHeight;
  const movingDisabled = isStage4MovingDisabled();

  if (!movingDisabled) {
    let dx = 0;
    let dy = 0;
    if (state.keys.w) dy -= 1;
    if (state.keys.s) dy += 1;
    if (state.keys.a && !state.keys.d) {
      dx = -1;
      state.facingLeft = true;
    }
    if (state.keys.d && !state.keys.a) {
      dx = 1;
      state.facingLeft = false;
    }

    updateFacing();

    if (dx !== 0 || dy !== 0) {
      clearClickTarget("stage4_key");
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;

      const currentSpeed = state.keys.shift ? SPRITE_CFG.speed * 1.7 : SPRITE_CFG.speed;
      const moveX = (dx * currentSpeed * deltaTime) / 1000;
      const moveY = (dy * currentSpeed * deltaTime) / 1000;

      const candidateX = Math.max(0, Math.min(state.posX + moveX, maxW - state.displaySize));
      if (canMoveMapTo(candidateX, state.posY, maxW, maxH)) {
        state.posX = candidateX;
      }

      const candidateY = Math.max(0, Math.min(state.posY + moveY, maxH - state.displaySize));
      if (canMoveMapTo(state.posX, candidateY, maxW, maxH)) {
        state.posY = candidateY;
      }

      updatePosition();
      setAnimation(state.keys.shift ? "run" : "walk");
    } else {
      const movedByClick = stepClickToMove(deltaTime, {
        maxW,
        maxH,
        useCollision: true,
        horizontalOnly: false
      });
      if (!movedByClick) {
        setAnimation("idle");
      }
    }
  } else {
    clearClickTarget("stage4_moving_disabled");
    updateFacing();
    setAnimation("idle");
  }

  animate(deltaTime);
  updateCrowdAnimation("stage4-npc-crowd", ".stage4-npc-clone", deltaTime);
  updateStage4QuestProximity();
  requestAnimationFrame(stage4Loop);
}

export function stage5Loop(timestamp) {
  if (state.gamePhase !== "stage5") return;

  const deltaTime = state.lastTime ? timestamp - state.lastTime : 0;
  state.lastTime = timestamp;

  showStage5IntroBox(state);
  ensureStage5QuestMark(state, state.stage);

  const maxW = state.stage.clientWidth;
  const maxH = state.stage.clientHeight;
  const groundRatio = 0.92;
  state.posY = Math.max(0, maxH * groundRatio - state.displaySize);

  const dialogOpen = isStage5QuestDialogOpen();

  if (!dialogOpen) {
    let dx = 0;
    if (state.keys.a && !state.keys.d) {
      dx = -1;
      state.facingLeft = true;
    }
    if (state.keys.d && !state.keys.a) {
      dx = 1;
      state.facingLeft = false;
    }

    updateFacing();

    if (dx !== 0) {
      clearClickTarget("stage5_key");
      if (isStage5IntroOpen()) {
        closeStage5IntroBox();
      }

      const currentSpeed = state.keys.shift ? SPRITE_CFG.speed * 1.7 : SPRITE_CFG.speed;
      state.posX += (dx * currentSpeed * deltaTime) / 1000;
      state.posX = Math.max(0, Math.min(state.posX, maxW - state.displaySize));

      updatePosition();
      setAnimation(state.keys.shift ? "run" : "walk");
    } else {
      const movedByClick = stepClickToMove(deltaTime, {
        maxW,
        maxH,
        useCollision: false,
        horizontalOnly: true,
        onStartMove: () => {
          if (isStage5IntroOpen()) {
            closeStage5IntroBox();
          }
        }
      });

      if (!movedByClick) {
        updatePosition();
        setAnimation("idle");
      }
    }
  } else {
    clearClickTarget("stage5_dialog_open");
    updateFacing();
    updatePosition();
    setAnimation("idle");
  }

  animate(deltaTime);
  updateStage5QuestProximity(state);
  requestAnimationFrame(stage5Loop);
}

let placedOnRight = false;
export function resetStage6LoopPlacement() {
  placedOnRight = false;
}

export function stage6Loop(timestamp) {
  if (state.gamePhase !== "stage6") return;

  const deltaTime = state.lastTime ? timestamp - state.lastTime : 0;
  state.lastTime = timestamp;

  if (state.stage) {
    const maxW = state.stage.clientWidth;
    const maxH = state.stage.clientHeight;
    const groundRatio = 0.92;
    const groundY = Math.max(0, maxH * groundRatio - (state.displaySize || 0));

    if (!placedOnRight) {
      placedOnRight = true;
      state.posX = Math.max(0, maxW - (state.displaySize || 0) - 64);
      state.posY = groundY;
      state.facingLeft = true;
      updateFacing();
      if (typeof updatePosition === "function") {
        updatePosition();
      } else if (state.character) {
        state.character.style.left = `${state.posX}px`;
        state.character.style.top = `${state.posY}px`;
      }
      if (typeof setAnimation === "function") {
        setAnimation("idle");
      }
    } else {
      state.posY = groundY;
    }

    ensureStage6LeftTextbox(state, state.stage);
  }

  if (typeof animate === "function") {
    animate(deltaTime);
  }

  requestAnimationFrame(stage6Loop);
}

export function stage7Loop(timestamp) {
  if (state.gamePhase !== "stage7") return;

  const deltaTime = state.lastTime ? timestamp - state.lastTime : 0;
  state.lastTime = timestamp;

  const frame = getMapFrame("stage7-map-frame");
  const maxW = frame ? frame.clientWidth : state.stage.clientWidth;
  const maxH = frame ? frame.clientHeight : state.stage.clientHeight;
  const locked = isStage7MovementLocked();

  if (!locked) {
    let dx = 0;
    let dy = 0;
    if (state.keys.w) dy -= 1;
    if (state.keys.s) dy += 1;
    if (state.keys.a && !state.keys.d) {
      dx = -1;
      state.facingLeft = true;
    }
    if (state.keys.d && !state.keys.a) {
      dx = 1;
      state.facingLeft = false;
    }

    updateFacing();

    if (dx !== 0 || dy !== 0) {
      clearClickTarget("stage7_key");
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;

      const currentSpeed = state.keys.shift ? SPRITE_CFG.speed * 1.7 : SPRITE_CFG.speed;
      const moveX = (dx * currentSpeed * deltaTime) / 1000;
      const moveY = (dy * currentSpeed * deltaTime) / 1000;

      const candidateX = Math.max(0, Math.min(state.posX + moveX, maxW - state.displaySize));
      if (canMoveMapTo(candidateX, state.posY, maxW, maxH)) {
        state.posX = candidateX;
      }

      const candidateY = Math.max(0, Math.min(state.posY + moveY, maxH - state.displaySize));
      if (canMoveMapTo(state.posX, candidateY, maxW, maxH)) {
        state.posY = candidateY;
      }

      updatePosition();
      setAnimation(state.keys.shift ? "run" : "walk");
    } else if (!hasManualKeyInput(false)) {
      const movedByClick = stepClickToMove(deltaTime, {
        maxW,
        maxH,
        useCollision: true,
        horizontalOnly: false
      });
      if (!movedByClick) {
        setAnimation("idle");
      }
    } else {
      setAnimation("idle");
    }
  } else {
    clearClickTarget("stage7_locked");
    updateFacing();
    setAnimation("idle");
  }

  animate(deltaTime);
  updateCrowdAnimation("stage7-npc-crowd", ".stage7-npc-clone", deltaTime);
  updateStage7GameplayProximity();
  requestAnimationFrame(stage7Loop);
}

export function stage7CutsceneLoop(timestamp) {
  if (state.gamePhase !== "stage7-cutscene") return;

  const rawDelta = state.lastTime ? timestamp - state.lastTime : 0;
  state.lastTime = timestamp;
  const deltaTime = Math.min(rawDelta, 100);

  animate(deltaTime);
  updateCrowdAnimation("stage7-npc-crowd", ".stage7-npc-clone", deltaTime);
  stepStage7Cutscene(deltaTime);

  requestAnimationFrame(stage7CutsceneLoop);
}

export function stage8Loop(timestamp) {
  if (state.gamePhase !== "stage8") return;

  const rawDelta = state.lastTime ? timestamp - state.lastTime : 0;
  state.lastTime = timestamp;
  const deltaTime = Math.min(rawDelta, 100);

  setAnimation("idle");
  animate(deltaTime);
  updateCrowdAnimation("stage8-npc-crowd", ".stage8-npc-clone", deltaTime);

  requestAnimationFrame(stage8Loop);
}

export function stage9Loop(timestamp) {
  if (state.gamePhase !== "stage9") return;

  const rawDelta = state.lastTime ? timestamp - state.lastTime : 0;
  state.lastTime = timestamp;
  const deltaTime = Math.min(rawDelta, 100);

  animate(deltaTime);
  updateCrowdAnimation("stage9-npc-crowd", ".stage9-npc-clone", deltaTime);

  requestAnimationFrame(stage9Loop);
}