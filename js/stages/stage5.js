// stage5_quest.js
import { state } from "../state.js";
import { renderBoxes } from "../xGeneral/d_boxRenderer.js"; // chỉnh path tương ứng với vị trí file thực tế
import { clearClickTarget } from "../xGeneral/clickToMove.js"; // chỉnh path nếu clickToMove nằm chỗ khác

const STAGE5_QUEST_ANCHORS = {
  stairLeft: {
    // Chân cầu thang trái: kiểm tra kiến trúc
    xRatio: 0.3,
    yRatio: 0.88,
    interactRadiusPx: 56,
    label: "[F] Kiểm tra"
  },
  stairRight: {
    // Chân cầu thang phải (gian bếp của nữ): vào nhà nấu ăn
    xRatio: 0.7,
    yRatio: 0.88,
    interactRadiusPx: 56,
    label: "[F] Vào nhà nấu ăn"
  }
};

const MARK_CFG = {
  imgSrc: new URL("../../img/quest_mark.png", import.meta.url).href,
  sizePx: 36
};

let introHandle = null;
let stairHandle = null;

const TOP_RIGHT_BOX_WIDTH = "min(440px, 42vw)";

const stage5QuestState = {
  // step 1: kiểm tra cầu thang trái | step 2: vào nhà nấu ăn (cầu thang phải)
  step: 1,
  dialogOpen: false,
  token: 0,
  onEnterHouse: null
};

const stage5IntroState = {
  shown: false,
  open: false,
  token: 0
};

let stageRef = null;
let getStateRef = null;
let keydownBound = false;

function getHost() {
  if (typeof getStateRef === "function") {
    const s = getStateRef();
    if (s && s.stage) return s.stage;
  }
  return stageRef || document.body;
}

function getGameState() {
  return typeof getStateRef === "function" ? getStateRef() : state;
}

function getActiveAnchor() {
  return stage5QuestState.step === 1
    ? STAGE5_QUEST_ANCHORS.stairLeft
    : STAGE5_QUEST_ANCHORS.stairRight;
}

function getAnchorCoords(host, anchor) {
  return {
    x: host.clientWidth * anchor.xRatio,
    y: host.clientHeight * anchor.yRatio
  };
}

function isStage5LabelInteractable(label) {
  const s = getGameState();
  if (!s || s.gamePhase !== "stage5") return false;
  if (!label || label.style.display === "none") return false;
  if (stage5QuestState.dialogOpen) return false;
  return true;
}

export function setStage5OnComplete(callback) {
  stage5QuestState.onEnterHouse = typeof callback === "function" ? callback : null;
}

export function isStage5QuestDialogOpen() {
  return stage5QuestState.dialogOpen;
}

export function isStage5IntroOpen() {
  return Boolean(stage5IntroState.open && introHandle);
}

export function resetStage5Intro() {
  stage5IntroState.shown = false;
  stage5IntroState.open = false;
  stage5IntroState.token += 1;
  introHandle?.close();
  introHandle = null;
}

export function closeStage5IntroBox() {
  if (!stage5IntroState.open && !introHandle) return;
  stage5IntroState.open = false;
  stage5IntroState.token += 1;
  introHandle?.close();
  introHandle = null;
}

export function resetStage5Quest() {
  stage5QuestState.step = 1;
  stage5QuestState.dialogOpen = false;
  stage5QuestState.token += 1;
  document.getElementById("stage5-quest-dialog-overlay")?.remove();
  document.getElementById("stage5-stair-mark")?.remove();
  document.getElementById("stage5-quest-label")?.remove();
  resetStage5Intro();
}

export function ensureStage5QuestMark(stateObj, stageEl) {
  if (stateObj) getStateRef = () => stateObj;
  if (stageEl) stageRef = stageEl;

  const host = getHost();
  if (!host) return;

  const anchor = getActiveAnchor();
  const { x, y } = getAnchorCoords(host, anchor);

  let mark = document.getElementById("stage5-stair-mark");
  if (!mark) {
    mark = document.createElement("img");
    mark.id = "stage5-stair-mark";
    mark.alt = "Quest mark";
    mark.src = MARK_CFG.imgSrc;
    Object.assign(mark.style, {
      position: "absolute",
      width: `${MARK_CFG.sizePx}px`,
      height: `${MARK_CFG.sizePx}px`,
      objectFit: "contain",
      transform: "translate(-50%, -100%)",
      zIndex: "42",
      pointerEvents: "none",
      imageRendering: "pixelated",
      filter: "drop-shadow(0 2px 6px rgba(0, 0, 0, 0.5))"
    });
    mark.onerror = () => {
      mark.style.display = "none";
    };
    host.appendChild(mark);
  }

  mark.style.left = `${x}px`;
  mark.style.top = `${y - 8}px`;
  mark.style.display = stage5QuestState.dialogOpen ? "none" : "block";

  let label = document.getElementById("stage5-quest-label");
  if (!label) {
    label = document.createElement("button"); // dùng button để chuẩn accessibility + click/tap
    label.type = "button";
    label.id = "stage5-quest-label";
    label.className = "btn stage5-quest-btn";
    label.dataset.ui = "true";
    Object.assign(label.style, {
      display: "none",
      position: "absolute",
      transform: "translate(-50%, -100%)",
      zIndex: "43",
      pointerEvents: "auto",
      cursor: "pointer",
      whiteSpace: "nowrap",
      fontFamily: '"Courier New", Courier, monospace',
      fontWeight: "700",
      fontSize: "13px",
      color: "#fff6dc",
      background: "rgba(74, 40, 16, 0.94)",
      border: "2px solid #e8b878",
      borderRadius: "6px",
      padding: "3px 8px"
    });

    label.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      try {
        clearClickTarget("stage5_label_click");
      } catch (_) {}
    });

    label.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!isStage5LabelInteractable(label)) return;
      handleStage5Interact();
    });

    host.appendChild(label);
  }

  label.textContent = anchor.label;
  label.style.left = `${x}px`;
  label.style.top = `${y - MARK_CFG.sizePx - 14}px`;
}

export function updateStage5QuestProximity(stateObj) {
  const s = stateObj || getGameState();
  if (!s || s.gamePhase !== "stage5" || !s.character) return;

  const host = getHost();
  const label = document.getElementById("stage5-quest-label");
  const mark = document.getElementById("stage5-stair-mark");
  if (!host || !label) return;

  if (stage5QuestState.dialogOpen) {
    label.style.display = "none";
    if (mark) mark.style.display = "none";
    return;
  }

  ensureStage5QuestMark(s, s.stage);
  const anchor = getActiveAnchor();
  const { x } = getAnchorCoords(host, anchor);
  const charCenterX = (s.posX || 0) + (s.displaySize || 32) / 2;
  const near = Math.abs(charCenterX - x) <= anchor.interactRadiusPx;

  label.style.display = near ? "block" : "none";
}

export function showStage5IntroBox(stateObj, lines = null) {
  if (stateObj) getStateRef = () => stateObj;
  if (stage5IntroState.shown || stage5IntroState.open) return;

  const host = getHost();
  if (!host) return;

  stage5IntroState.shown = true;
  stage5IntroState.open = true;
  stage5IntroState.token += 1;
  const runToken = stage5IntroState.token;

  introHandle?.close();
  introHandle = renderBoxes({
    host,
    groupKey: lines ? undefined : "stage5-intro",
    lines,
    style: "wood",
    position: "top-right",
    mode: "click",
    isValid: () => runToken === stage5IntroState.token && state.gamePhase === "stage5",
    onDone: () => {
      if (runToken === stage5IntroState.token) {
        stage5IntroState.open = false;
        introHandle = null;
      }
    }
  });
}

export async function openStage5StairDialog(lines = null) {
  const host = getHost();
  if (!host) return;

  closeStage5IntroBox();

  stage5QuestState.dialogOpen = true;
  stage5QuestState.token += 1;
  const runToken = stage5QuestState.token;

  const label = document.getElementById("stage5-quest-label");
  const mark = document.getElementById("stage5-stair-mark");
  if (label) label.style.display = "none";
  if (mark) mark.style.display = "none";

  stairHandle?.close();
  stairHandle = renderBoxes({
    host,
    groupKey: lines ? undefined : "stage5-stair",
    lines,
    style: "wood",
    position: "top-right",
    mode: "click",
    lastHint: "Hãy nhấn vào bảng để tiếp tục nhiệm vụ",
    isValid: () => runToken === stage5QuestState.token && state.gamePhase === "stage5"
  });

  await stairHandle.promise;

  const completedNormally = runToken === stage5QuestState.token;
  stairHandle = null;
  stage5QuestState.dialogOpen = false;

  if (completedNormally) {
    stage5QuestState.step = 2;
    ensureStage5QuestMark();
  }
}

function handleStage5Interact() {
  if (stage5QuestState.dialogOpen) return;

  if (stage5QuestState.step === 1) {
    openStage5StairDialog();
    return;
  }

  if (stage5QuestState.step === 2) {
    closeStage5IntroBox();
    const cb = stage5QuestState.onEnterHouse;
    resetStage5Quest();
    if (typeof cb === "function") {
      cb();
    }
  }
}

if (!keydownBound) {
  keydownBound = true;
  window.addEventListener("keydown", (e) => {
    const s = getGameState();
    if (!s || s.gamePhase !== "stage5") return;
    if (e.key === "f" || e.key === "F") {
      const label = document.getElementById("stage5-quest-label");
      if (isStage5LabelInteractable(label)) {
        handleStage5Interact();
      }
    }
  });
}