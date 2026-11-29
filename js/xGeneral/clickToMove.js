// ./clickToMove.js
import { dom, SPRITE_CFG, state } from "../state.js";
import { updateFacing, updatePosition, setAnimation } from "./b_helpers.js";
import { canMoveMapTo, getMapFrame } from "./c_stageMap.js";

const INTERACTIVE_SELECTOR = [
  "button",
  "a",
  "input",
  "select",
  "textarea",
  "[role=\"button\"]",
  ".btn",
  ".textbox",
  ".dialog",
  ".quest-mark",
  "[data-ui]"
].join(",");

const clickTarget = {
  active: false,
  x: 0,
  y: 0,
  phase: null
};

let lastLogTime = 0;

function isDebugEnabled() {
  return Boolean(
    state?.debugClickMove ||
    (typeof window !== "undefined" && window.__DEBUG_CLICK_MOVE__)
  );
}

function cLog(tag, payload) {
  if (!isDebugEnabled()) return;
  console.log(`[ClickToMove][${tag}]`, payload);
}

function cLogThrottled(tag, payload, intervalMs = 250) {
  if (!isDebugEnabled()) return;
  const now = performance.now();
  if (now - lastLogTime < intervalMs) return;
  lastLogTime = now;
  console.log(`[ClickToMove][${tag}]`, payload);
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

  const phaseEl = phase ? document.getElementById(phase) : null;
  if (phaseEl) return phaseEl;

  return state.stage || dom?.stage || null;
}

export function clearClickTarget(reason = "manual") {
  if (clickTarget.active) {
    cLog("CLEAR", {
      reason,
      phase: state.gamePhase,
      target: { x: Math.round(clickTarget.x), y: Math.round(clickTarget.y) },
      pos: { x: Math.round(state.posX), y: Math.round(state.posY) }
    });
  }
  clickTarget.active = false;
  clickTarget.phase = null;
}

export function bindClickToMove(allowedPhases = new Set(["stage2", "stage4", "stage5", "stage7"])) {
  const bindRoot = document.body || document.documentElement;
  if (!bindRoot || bindRoot.dataset.clickMoveBound === "1") return;
  bindRoot.dataset.clickMoveBound = "1";

  cLog("BIND_DOCUMENT", {
    phase: state.gamePhase,
    allowedPhases: [...allowedPhases]
  });

  document.addEventListener("pointerdown", (e) => {
    const phase = state.gamePhase;
    if (!allowedPhases.has(phase)) {
      cLog("IGNORE_PHASE", { phase, allowedPhases: [...allowedPhases] });
      return;
    }

    const matchedUI = e.target?.closest ? e.target.closest(INTERACTIVE_SELECTOR) : null;
    if (matchedUI) {
      cLog("BLOCKED_BY_UI", {
        phase,
        targetTag: e.target?.tagName,
        targetId: e.target?.id,
        matchedId: matchedUI.id,
        matchedClass: matchedUI.className
      });
      return;
    }

    const container = getActiveStageContainer(phase);
    if (!container) {
      cLog("NO_CONTAINER", { phase });
      return;
    }

    const rect = container.getBoundingClientRect();
    const size = state.displaySize || 0;

    const rawX = e.clientX - rect.left - size / 2;
    const rawY = e.clientY - rect.top - size / 2;
    const clampedX = Math.max(0, Math.min(rawX, container.clientWidth - size));
    const clampedY = Math.max(0, Math.min(rawY, container.clientHeight - size));

    clickTarget.x = clampedX;
    clickTarget.y = clampedY;
    clickTarget.phase = phase;
    clickTarget.active = true;

    cLog("SET_TARGET", {
      phase,
      containerId: container.id || container.tagName,
      rect: {
        left: Math.round(rect.left),
        top: Math.round(rect.top),
        w: Math.round(rect.width),
        h: Math.round(rect.height)
      },
      client: { x: Math.round(e.clientX), y: Math.round(e.clientY) },
      posBefore: { x: Math.round(state.posX), y: Math.round(state.posY) },
      clampedTarget: { x: Math.round(clampedX), y: Math.round(clampedY) }
    });
  });
}

export function hasManualKeyInput(horizontalOnly = false) {
  if (!state.keys) return false;
  if (horizontalOnly) return Boolean(state.keys.a || state.keys.d);
  return Boolean(state.keys.w || state.keys.a || state.keys.s || state.keys.d);
}

/**
 * Trả về true nếu nhân vật đang di chuyển theo click/tap trong frame hiện tại.
 */
export function stepClickToMove(
  deltaTime,
  {
    maxW,
    maxH,
    useCollision = false,
    horizontalOnly = false,
    onStartMove = null
  } = {}
) {
  if (!clickTarget.active) return false;

  if (clickTarget.phase !== state.gamePhase) {
    cLog("PHASE_MISMATCH", {
      targetPhase: clickTarget.phase,
      currentPhase: state.gamePhase
    });
    return false;
  }

  if (hasManualKeyInput(horizontalOnly)) {
    clearClickTarget("manual_key_input");
    return false;
  }

  const diffX = clickTarget.x - state.posX;
  const diffY = horizontalOnly ? 0 : clickTarget.y - state.posY;
  const dist = Math.hypot(diffX, diffY);
  const stopThreshold = 4;

  if (dist <= stopThreshold) {
    cLog("ARRIVED", {
      phase: state.gamePhase,
      dist: Number(dist.toFixed(2)),
      pos: { x: Math.round(state.posX), y: Math.round(state.posY) }
    });
    clearClickTarget("arrived");
    setAnimation("idle");
    return false;
  }

  if (typeof onStartMove === "function") {
    onStartMove();
  }

  const dx = diffX / dist;
  const dy = horizontalOnly ? 0 : diffY / dist;

  if (Math.abs(diffX) > stopThreshold) {
    state.facingLeft = diffX < 0;
  }
  updateFacing();

  const speed = state.keys?.shift ? SPRITE_CFG.speed * 1.7 : SPRITE_CFG.speed;
  const moveX = (dx * speed * deltaTime) / 1000;
  const moveY = (dy * speed * deltaTime) / 1000;

  const candidateX = Math.max(0, Math.min(state.posX + moveX, maxW - state.displaySize));
  const canMoveX = !useCollision || canMoveMapTo(candidateX, state.posY, maxW, maxH);
  if (canMoveX) {
    state.posX = candidateX;
  }

  let canMoveY = true;
  if (!horizontalOnly) {
    const candidateY = Math.max(0, Math.min(state.posY + moveY, maxH - state.displaySize));
    canMoveY = !useCollision || canMoveMapTo(state.posX, candidateY, maxW, maxH);
    if (canMoveY) {
      state.posY = candidateY;
    }
  }

  if (horizontalOnly ? !canMoveX : !canMoveX && !canMoveY) {
    cLog("BLOCKED_BY_COLLISION", {
      phase: state.gamePhase,
      pos: { x: Math.round(state.posX), y: Math.round(state.posY) },
      candidate: { x: Math.round(candidateX), y: Math.round(state.posY + moveY) },
      bounds: { maxW, maxH, displaySize: state.displaySize },
      canMoveX,
      canMoveY
    });
    clearClickTarget("collision_blocked");
    setAnimation("idle");
    return false;
  }

  cLogThrottled("STEP", {
    phase: state.gamePhase,
    dt: Math.round(deltaTime),
    pos: { x: Number(state.posX.toFixed(1)), y: Number(state.posY.toFixed(1)) },
    target: { x: Math.round(clickTarget.x), y: Math.round(clickTarget.y) },
    dist: Math.round(dist),
    canMoveX,
    canMoveY
  });

  updatePosition();
  setAnimation(state.keys?.shift ? "run" : "walk");
  return true;
}