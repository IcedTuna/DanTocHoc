// js/stage7_minigames.js
import { SPRITE_CFG, state } from "../state.js";
import { STAGE7_ANIMATIONS } from "./stage7_gameplay.js";

const OVERLAY_ID = "stage7-minigame-overlay";
const LARGE_SCALE = 8;
const ITEM_IMG_SRC = new URL("../../img/item.png", import.meta.url).href;
const ITEM2_IMG_SRC = new URL("../../img/item2.png", import.meta.url).href;
const ITEM3_IMG_SRC = new URL("../../img/item3.png", import.meta.url).href;
let activeMinigameCleanups = new Set();

const FOLK_VIDEO_CONFIGS = {
  "nem-con": {
    title: "Trò chơi dân gian: Ném Còn",
    subtitle: "Tư liệu lễ hội xuống đồng – trò chơi Ném Còn",
    embedSrc:
      "https://www.facebook.com/plugins/video.php?height=476&href=https%3A%2F%2Fwww.facebook.com%2Freel%2F469134079600211%2F&show_text=false&width=267&t=0",
    frameWidth: 267,
    frameHeight: 476,
    allow:
      "autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
  },
  "danh-du": {
    title: "Trò chơi dân gian: Đánh Đu",
    subtitle: "Tư liệu lễ hội truyền thống – trò chơi Đánh Đu",
    embedSrc:
      "https://www.tiktok.com/player/v1/7612273092651470100?embed_from=webapp_share&music_info=1&description=1&autoplay=1&muted=1",
    frameWidth: 325,
    frameHeight: 578,
    allow:
      "accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture; web-share"
  }
};

function removeExistingOverlay() {
  document.querySelectorAll(`#${OVERLAY_ID}`).forEach((el) => el.remove());
}

export function cleanupStage7Minigames() {
  for (const fn of [...activeMinigameCleanups]) {
    try {
      fn();
    } catch {
      // Bỏ qua lỗi khi dọn dẹp
    }
  }
  activeMinigameCleanups.clear();
  removeExistingOverlay();
}

function getCharacterSheetInfo() {
  const frameSize = SPRITE_CFG.frameSize || 24;
  const cols = SPRITE_CFG.columns || 8;
  const bgUrl =
    state.character && getComputedStyle(state.character).backgroundImage !== "none"
      ? getComputedStyle(state.character).backgroundImage
      : `url("../../img/character.png")`;

  return { frameSize, cols, bgUrl };
}

function createScaledCharElement({
  scale = LARGE_SCALE,
  animKey = "idle",
  flip = false
} = {}) {
  const { frameSize, cols, bgUrl } = getCharacterSheetInfo();
  const displayPx = frameSize * scale;
  const anim = STAGE7_ANIMATIONS[animKey] || STAGE7_ANIMATIONS.idle;

  const el = document.createElement("div");
  el.className = "stage7-mg-char";
  Object.assign(el.style, {
    width: `${displayPx}px`,
    height: `${displayPx}px`,
    backgroundImage: bgUrl,
    backgroundSize: `${cols * displayPx}px auto`,
    backgroundRepeat: "no-repeat",
    imageRendering: "pixelated",
    pointerEvents: "none",
    transform: flip ? "scaleX(-1)" : "scaleX(1)"
  });

  let frameIdx = 0;
  let elapsed = 0;
  const frameDurationMs = animKey === "idle" ? 450 : 110;

  const applyFrame = () => {
    const frameNumber = anim.start + (frameIdx % anim.frames);
    const zeroBased = frameNumber - 1;
    const c = zeroBased % cols;
    const r = Math.floor(zeroBased / cols);
    el.style.backgroundPosition = `-${c * displayPx}px -${r * displayPx}px`;
  };

  applyFrame();

  return {
    el,
    size: displayPx,
    setFlip(nextFlip) {
      el.style.transform = nextFlip ? "scaleX(-1)" : "scaleX(1)";
    },
    step(dt) {
      if (anim.frames <= 1) return;
      elapsed += dt;
      if (elapsed >= frameDurationMs) {
        elapsed = 0;
        frameIdx = (frameIdx + 1) % anim.frames;
        applyFrame();
      }
    }
  };
}

function createBaseOverlay({ title, subtitle }) {
  removeExistingOverlay();

  const host =
    document.getElementById("stage7-map-frame") ||
    document.getElementById("stage7") ||
    document.body;

  const overlay = document.createElement("div");
  overlay.id = OVERLAY_ID;
  Object.assign(overlay.style, {
    position: "fixed",
    inset: "0",
    zIndex: "120",
    background: "rgba(12, 14, 18, 0.68)",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "12px",
    fontFamily: '"Courier New", Courier, monospace',
    color: "#fff8e7",
    userSelect: "none"
  });

  const header = document.createElement("div");
  Object.assign(header.style, {
    width: "min(860px, 92vw)",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px"
  });

  const titleWrap = document.createElement("div");
  const h2 = document.createElement("div");
  h2.textContent = title;
  Object.assign(h2.style, {
    fontSize: "20px",
    fontWeight: "700",
    color: "#ffd97d"
  });

  const sub = document.createElement("div");
  sub.textContent = subtitle;
  Object.assign(sub.style, {
    fontSize: "13px",
    opacity: "0.9"
  });
  titleWrap.append(h2, sub);

  const actions = document.createElement("div");
  Object.assign(actions.style, {
    display: "flex",
    alignItems: "center",
    gap: "8px"
  });

  const replayBtn = document.createElement("button");
  replayBtn.type = "button";
  replayBtn.textContent = "Bạn có muốn chơi lại?";
  replayBtn.style.display = "none";
  Object.assign(replayBtn.style, {
    padding: "6px 12px",
    borderRadius: "6px",
    border: "1px solid #f0c060",
    background: "rgba(92, 56, 18, 0.92)",
    color: "#fff6dc",
    fontFamily: "inherit",
    fontSize: "13px",
    fontWeight: "700",
    cursor: "pointer"
  });

  const finishBtn = document.createElement("button");
  finishBtn.type = "button";
  finishBtn.textContent = "Xác nhận kết thúc";
  finishBtn.style.display = "none";
  Object.assign(finishBtn.style, {
    padding: "6px 12px",
    borderRadius: "6px",
    border: "1px solid #7ee081",
    background: "rgba(28, 78, 42, 0.92)",
    color: "#eaffea",
    fontFamily: "inherit",
    fontSize: "13px",
    fontWeight: "700",
    cursor: "pointer"
  });

  actions.append(replayBtn, finishBtn);
  header.append(titleWrap, actions);

  const stageBox = document.createElement("div");
  Object.assign(stageBox.style, {
    position: "relative",
    width: "min(860px, 92vw)",
    height: "min(460px, 64vh)",
    borderRadius: "10px",
    border: "2px solid rgba(245, 210, 130, 0.55)",
    background: "rgba(28, 36, 28, 0.88)",
    overflow: "hidden"
  });

  const statusBar = document.createElement("div");
  Object.assign(statusBar.style, {
    minHeight: "24px",
    fontSize: "15px",
    fontWeight: "700",
    color: "#ffe8a3",
    textAlign: "center"
  });

  overlay.append(header, stageBox, statusBar);
  (host.parentElement || document.body).appendChild(overlay);

  return {
    overlay,
    stageBox,
    statusBar,
    replayBtn,
    finishBtn,
    cleanup: () => removeExistingOverlay()
  };
}

/**
 * Hiển thị video tư liệu trò chơi dân gian với nút trắng mờ "Skip >>"
 * Chạy xong / bấm Skip mới gọi callback và resolve Promise.
 */
export function showStage7FolkVideo({ spotId, title, onComplete } = {}) {
  return new Promise((resolve) => {
    const cfg = FOLK_VIDEO_CONFIGS[spotId] || FOLK_VIDEO_CONFIGS["nem-con"];
    const resolvedTitle = title || cfg.title;

    let done = false;

    const host =
      document.getElementById("stage7-map-frame") ||
      document.getElementById("stage7") ||
      document.body;

    removeExistingOverlay();

    const overlay = document.createElement("div");
    overlay.id = OVERLAY_ID;
    Object.assign(overlay.style, {
      position: "fixed",
      inset: "0",
      zIndex: "130",
      background: "rgba(10, 12, 16, 0.84)",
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

    const header = document.createElement("div");
    Object.assign(header.style, {
      width: "min(860px, 92vw)",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: "12px"
    });

    const titleWrap = document.createElement("div");
    const h2 = document.createElement("div");
    h2.textContent = resolvedTitle;
    Object.assign(h2.style, {
      fontSize: "20px",
      fontWeight: "700",
      color: "#ffd97d"
    });

    const sub = document.createElement("div");
    sub.textContent = cfg.subtitle;
    Object.assign(sub.style, {
      fontSize: "13px",
      opacity: "0.88"
    });
    titleWrap.append(h2, sub);

    const skipBtn = document.createElement("button");
    skipBtn.type = "button";
    skipBtn.textContent = "Skip >>";
    Object.assign(skipBtn.style, {
      padding: "7px 14px",
      borderRadius: "6px",
      border: "1px solid rgba(255, 255, 255, 0.45)",
      background: "rgba(255, 255, 255, 0.22)",
      backdropFilter: "blur(4px)",
      color: "rgba(255, 255, 255, 0.92)",
      fontFamily: "inherit",
      fontSize: "13px",
      fontWeight: "700",
      letterSpacing: "0.5px",
      cursor: "pointer"
    });

    skipBtn.addEventListener("mouseenter", () => {
      skipBtn.style.background = "rgba(255, 255, 255, 0.34)";
    });
    skipBtn.addEventListener("mouseleave", () => {
      skipBtn.style.background = "rgba(255, 255, 255, 0.22)";
    });

    const videoStage = document.createElement("div");
    Object.assign(videoStage.style, {
      position: "relative",
      width: "min(860px, 92vw)",
      height: "min(600px, 76vh)",
      borderRadius: "10px",
      border: "2px solid rgba(245, 210, 130, 0.55)",
      background: "rgba(18, 22, 28, 0.95)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden"
    });

    const iframe = document.createElement("iframe");
    iframe.src = cfg.embedSrc;
    iframe.width = String(cfg.frameWidth);
    iframe.height = String(cfg.frameHeight);
    iframe.title = resolvedTitle;
    iframe.allow = cfg.allow;
    iframe.allowFullscreen = true;
    iframe.setAttribute("allowfullscreen", "true");
    iframe.setAttribute("scrolling", "no");
    iframe.setAttribute("frameborder", "0");
    iframe.loading = "lazy";
    Object.assign(iframe.style, {
      border: "none",
      overflow: "hidden",
      maxWidth: "100%",
      maxHeight: "100%",
      borderRadius: "8px",
      background: "#000"
    });

    videoStage.appendChild(iframe);
    header.append(titleWrap, skipBtn);
    overlay.append(header, videoStage);
    (host.parentElement || document.body).appendChild(overlay);

    const finishVideo = (skipped = false) => {
      if (done) return;
      done = true;
      activeMinigameCleanups.delete(cleanup);
      iframe.src = "about:blank";
      removeExistingOverlay();

      if (typeof onComplete === "function") {
        onComplete({ spotId, skipped });
      }
      resolve({ finished: true, skipped });
    };

    const cleanup = () => {
      if (done) return;
      done = true;
      iframe.src = "about:blank";
      removeExistingOverlay();
      resolve({ finished: false, skipped: false });
    };

    activeMinigameCleanups.add(cleanup);
    skipBtn.addEventListener("click", () => finishVideo(true));
  });
}

/**
 * Minigame 1: Ném Còn
 */
export function playNemConMinigame() {
  return new Promise((resolve) => {
    let closed = false;
    let rafId = null;
    let videoPlaying = false;

    const minigameTitle = FOLK_VIDEO_CONFIGS["nem-con"].title;

    const ui = createBaseOverlay({
      title: minigameTitle,
      subtitle:
        "Nhấn giữ & kéo item bên trái để chỉnh hướng/lực, thả chuột để ném bay qua khung.",
    });

    const dispose = () => {
      if (closed) return;
      closed = true;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      ui.cleanup();
    };
    activeMinigameCleanups.add(dispose);

    const finishWith = (result) => {
      if (closed || videoPlaying) return;
      activeMinigameCleanups.delete(dispose);
      dispose();
      resolve(result);
    };

    const completeAfterVideo = (won) => {
      if (closed || videoPlaying) return;
      videoPlaying = true;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      activeMinigameCleanups.delete(dispose);
      ui.cleanup();

      showStage7FolkVideo({
        spotId: "nem-con",
        title: minigameTitle,
        onComplete: () => {
          closed = true;
          resolve({ finished: true, won });
        }
      });
    };

    const w = ui.stageBox.clientWidth || 820;
    const h = ui.stageBox.clientHeight || 440;

    const charCtrl = createScaledCharElement({
      scale: LARGE_SCALE,
      animKey: "idle",
      flip: false
    });
    charCtrl.el.style.position = "absolute";
    charCtrl.el.style.left = "16px";
    charCtrl.el.style.bottom = "16px";
    ui.stageBox.appendChild(charCtrl.el);

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    Object.assign(canvas.style, {
      position: "absolute",
      inset: "0",
      pointerEvents: "none"
    });
    ui.stageBox.appendChild(canvas);
    const ctx = canvas.getContext("2d");

    const hoopRx = 14;
    const hoopRy = 42;
    const hoopCenterX = w - 135;
    const hoopCenterY = Math.max(82, h * 0.34);

    const poleX = hoopCenterX;
    const poleTopY = hoopCenterY + hoopRy;
    const poleBottomY = h - 20;

    const hoopHit = {
      left: hoopCenterX - hoopRx - 8,
      right: hoopCenterX + hoopRx + 8,
      top: hoopCenterY - hoopRy - 8,
      bottom: hoopCenterY + hoopRy + 8
    };

    const tasselColors = ["#ff6b6b", "#ffd93d", "#6bcb77", "#4d96ff", "#ff9f45"];

    const drawPoleAndHoop = () => {
      ctx.save();

      ctx.strokeStyle = "#d4a338";
      ctx.lineWidth = 9;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(poleX, poleBottomY);
      ctx.lineTo(poleX, poleTopY);
      ctx.stroke();

      ctx.strokeStyle = "#9c6f19";
      ctx.lineWidth = 2.5;
      for (let y = poleBottomY - 38; y > poleTopY + 10; y -= 48) {
        ctx.beginPath();
        ctx.moveTo(poleX - 6, y);
        ctx.lineTo(poleX + 6, y);
        ctx.stroke();
      }

      const tasselCount = 12;
      for (let i = 0; i < tasselCount; i++) {
        const theta = (i / tasselCount) * Math.PI * 2;
        const rx = hoopCenterX + Math.cos(theta) * hoopRx;
        const ry = hoopCenterY + Math.sin(theta) * hoopRy;
        const tasselLen = 14 + (i % 3) * 4;

        ctx.strokeStyle = tasselColors[i % tasselColors.length];
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx, ry + tasselLen);
        ctx.stroke();
      }

      ctx.strokeStyle = "#f5c84c";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(hoopCenterX, hoopCenterY, hoopRx, hoopRy, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    };

    const itemSize = 96;
    const startX = Math.min(w * 0.22, 185);
    const startY = Math.max(36, h - itemSize - 92);

    const itemImg = document.createElement("img");
    itemImg.src = ITEM_IMG_SRC;
    itemImg.alt = "item";
    Object.assign(itemImg.style, {
      position: "absolute",
      left: `${startX}px`,
      top: `${startY}px`,
      width: `${itemSize}px`,
      height: `${itemSize}px`,
      objectFit: "contain",
      cursor: "grab",
      zIndex: "10",
      transformOrigin: "center bottom",
      transform: "rotate(0rad)"
    });
    ui.stageBox.appendChild(itemImg);

    let mode = "aim";
    let dragging = false;
    let scoredThroughHoop = false;
    let dragX = startX;
    let dragY = startY;
    let ix = startX;
    let iy = startY;
    let vx = 0;
    let vy = 0;
    let angleRad = 0;

    const gravity = 720;
    const maxPull = 145;
    const powerScale = 13.5;
    const holdSpinSpeedRad = 15;

    const setItemSrc = (src) => {
      if (itemImg.src !== src) {
        itemImg.src = src;
      }
    };

    const getPivotPos = (x, y) => ({
      px: x + itemSize / 2,
      py: y + itemSize
    });

    const getTangentAngleRad = (velX, velY) => {
      const tangentRad = Math.atan2(velY, velX);
      return tangentRad + Math.PI / 2;
    };

    const syncItemVisual = () => {
      itemImg.style.left = `${ix}px`;
      itemImg.style.top = `${iy}px`;
      itemImg.style.transform = `rotate(${angleRad}rad)`;
    };

    const redrawScene = () => {
      ctx.clearRect(0, 0, w, h);
      drawPoleAndHoop();

      if (dragging && mode === "aim") {
        const dx = startX - dragX;
        const dy = startY - dragY;
        const launchVx = dx * powerScale;
        const launchVy = dy * powerScale;

        const startPivot = getPivotPos(startX, startY);
        const dragPivot = getPivotPos(dragX, dragY);

        ctx.save();
        ctx.strokeStyle = "#ffd56b";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(startPivot.px, startPivot.py);
        ctx.lineTo(dragPivot.px, dragPivot.py);
        ctx.stroke();

        ctx.fillStyle = "rgba(255, 224, 130, 0.85)";
        for (let step = 1; step <= 12; step++) {
          const t = step * 0.055;
          const px = startPivot.px + launchVx * t;
          const py = startPivot.py + launchVy * t + 0.5 * gravity * t * t;
          ctx.beginPath();
          ctx.arc(px, py, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    };

    const resetRound = () => {
      mode = "aim";
      dragging = false;
      scoredThroughHoop = false;
      ix = startX;
      iy = startY;
      dragX = startX;
      dragY = startY;
      vx = 0;
      vy = 0;
      angleRad = 0;
      setItemSrc(ITEM_IMG_SRC);
      itemImg.style.cursor = "grab";
      syncItemVisual();
      ui.statusBar.textContent = "";
      ui.replayBtn.style.display = "none";
      ui.finishBtn.style.display = "none";
      redrawScene();
    };

    itemImg.addEventListener("pointerdown", (e) => {
      if (mode !== "aim") return;
      e.preventDefault();
      dragging = true;
      setItemSrc(ITEM2_IMG_SRC);
      itemImg.style.cursor = "grabbing";
      itemImg.setPointerCapture(e.pointerId);
      redrawScene();
    });

    itemImg.addEventListener("pointermove", (e) => {
      if (!dragging || mode !== "aim") return;
      const rect = ui.stageBox.getBoundingClientRect();
      let rawX = e.clientX - rect.left - itemSize / 2;
      let rawY = e.clientY - rect.top - itemSize / 2;

      const dx = rawX - startX;
      const dy = rawY - startY;
      const dist = Math.hypot(dx, dy);
      if (dist > maxPull) {
        rawX = startX + (dx / dist) * maxPull;
        rawY = startY + (dy / dist) * maxPull;
      }

      dragX = rawX;
      dragY = rawY;
      ix = dragX;
      iy = dragY;
      syncItemVisual();
      redrawScene();
    });

    const releaseBall = () => {
      if (!dragging || mode !== "aim") return;
      dragging = false;
      itemImg.style.cursor = "default";

      const pullDx = startX - dragX;
      const pullDy = startY - dragY;
      if (Math.hypot(pullDx, pullDy) < 6) {
        ix = startX;
        iy = startY;
        angleRad = 0;
        setItemSrc(ITEM_IMG_SRC);
        itemImg.style.cursor = "grab";
        syncItemVisual();
        redrawScene();
        return;
      }

      scoredThroughHoop = false;
      vx = pullDx * powerScale;
      vy = pullDy * powerScale;
      setItemSrc(vy >= 0 ? ITEM3_IMG_SRC : ITEM2_IMG_SRC);
      angleRad = getTangentAngleRad(vx, vy);
      mode = "flying";
      syncItemVisual();
      redrawScene();
    };

    itemImg.addEventListener("pointerup", releaseBall);
    itemImg.addEventListener("pointercancel", releaseBall);

    ui.replayBtn.addEventListener("click", resetRound);
    ui.finishBtn.addEventListener("click", () =>
      completeAfterVideo(scoredThroughHoop)
    );

    redrawScene();

    let lastTs = null;
    const loop = (ts) => {
      if (closed || videoPlaying) return;
      if (lastTs === null) lastTs = ts;
      const dt = Math.min(50, Math.max(0, ts - lastTs));
      lastTs = ts;
      const sec = dt / 1000;

      charCtrl.step(dt);

      if (mode === "aim" && dragging) {
        setItemSrc(ITEM2_IMG_SRC);
        angleRad += holdSpinSpeedRad * sec;
        syncItemVisual();
      } else if (mode === "flying") {
        vy += gravity * sec;
        ix += vx * sec;
        iy += vy * sec;

        setItemSrc(vy >= 0 ? ITEM3_IMG_SRC : ITEM2_IMG_SRC);
        angleRad = getTangentAngleRad(vx, vy);
        syncItemVisual();

        const centerX = ix + itemSize * 0.5;
        const centerY = iy + itemSize * 0.5;
        if (
          centerX >= hoopHit.left &&
          centerX <= hoopHit.right &&
          centerY >= hoopHit.top &&
          centerY <= hoopHit.bottom
        ) {
          scoredThroughHoop = true;
        }

        const outOfBounds =
          ix + itemSize < 0 || ix > w || iy + itemSize < 0 || iy > h;

        if (outOfBounds) {
          mode = "ended";
          ui.statusBar.textContent = scoredThroughHoop
            ? "Item đã bay qua vòng còn! Bạn có muốn chơi lại?"
            : "Item đã bay ra ngoài mà chưa qua vòng! Bạn có muốn chơi lại?";
          ui.replayBtn.style.display = "inline-block";
          ui.finishBtn.style.display = "inline-block";
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
  });
}

/**
 * Minigame 2: Đánh Đu
 */
export function playDanhDuMinigame() {
  return new Promise((resolve) => {
    let closed = false;
    let rafId = null;
    let videoPlaying = false;

    const minigameTitle = FOLK_VIDEO_CONFIGS["danh-du"].title;

    const ui = createBaseOverlay({
      title: minigameTitle,
      subtitle:
        "Canh lúc kim nằm trong vạch An toàn rồi nhấn Space hoặc nút Chốt lực!"
    });

    const onKeyDown = (e) => {
      if (e.code === "Space" && phase === "swinging") {
        e.preventDefault();
        lockAttempt();
      }
    };

    const dispose = () => {
      if (closed) return;
      closed = true;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      window.removeEventListener("keydown", onKeyDown);
      ui.cleanup();
    };
    activeMinigameCleanups.add(dispose);

    const completeAfterVideo = (won) => {
      if (closed || videoPlaying) return;
      videoPlaying = true;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      window.removeEventListener("keydown", onKeyDown);
      activeMinigameCleanups.delete(dispose);
      ui.cleanup();

      showStage7FolkVideo({
        spotId: "danh-du",
        title: minigameTitle,
        onComplete: () => {
          closed = true;
          resolve({ finished: true, won });
        }
      });
    };

    const w = ui.stageBox.clientWidth || 820;
    const h = ui.stageBox.clientHeight || 440;
    const swingAreaH = h - 84;

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = swingAreaH;
    Object.assign(canvas.style, {
      position: "absolute",
      left: "0",
      top: "0",
      pointerEvents: "none"
    });
    ui.stageBox.appendChild(canvas);
    const ctx = canvas.getContext("2d");

    const charLayer = document.createElement("div");
    Object.assign(charLayer.style, {
      position: "absolute",
      inset: "0",
      pointerEvents: "none"
    });
    ui.stageBox.appendChild(charLayer);

    let activeCharCtrl = null;
    const mountChar = (animKey, flip = false) => {
      charLayer.innerHTML = "";
      activeCharCtrl = createScaledCharElement({
        scale: LARGE_SCALE,
        animKey,
        flip
      });
      activeCharCtrl.el.style.position = "absolute";
      activeCharCtrl.el.style.transformOrigin = "center bottom";
      charLayer.appendChild(activeCharCtrl.el);
      return activeCharCtrl;
    };

    const meterWrap = document.createElement("div");
    Object.assign(meterWrap.style, {
      position: "absolute",
      left: "50%",
      bottom: "18px",
      transform: "translateX(-50%)",
      width: "min(520px, 82%)",
      display: "flex",
      alignItems: "center",
      gap: "10px"
    });

    const track = document.createElement("div");
    Object.assign(track.style, {
      position: "relative",
      flex: "1",
      height: "24px",
      borderRadius: "6px",
      background: "rgba(255, 255, 255, 0.14)",
      border: "1px solid rgba(255, 230, 160, 0.6)",
      overflow: "hidden"
    });

    const safeZone = document.createElement("div");
    const safeWidthPct = 22;
    Object.assign(safeZone.style, {
      position: "absolute",
      top: "0",
      bottom: "0",
      width: `${safeWidthPct}%`,
      background: "rgba(96, 219, 126, 0.55)",
      borderLeft: "2px solid #8ff0a4",
      borderRight: "2px solid #8ff0a4"
    });

    const needle = document.createElement("div");
    Object.assign(needle.style, {
      position: "absolute",
      top: "-2px",
      bottom: "-2px",
      width: "4px",
      background: "#ff5c5c",
      boxShadow: "0 0 8px #ff5c5c"
    });

    const lockBtn = document.createElement("button");
    lockBtn.type = "button";
    lockBtn.textContent = "Chốt lực";
    Object.assign(lockBtn.style, {
      padding: "5px 12px",
      borderRadius: "6px",
      border: "1px solid #ffd56b",
      background: "rgba(130, 75, 20, 0.95)",
      color: "#fff8e7",
      fontFamily: "inherit",
      fontSize: "13px",
      fontWeight: "700",
      cursor: "pointer"
    });

    track.append(safeZone, needle);
    meterWrap.append(track, lockBtn);
    ui.stageBox.appendChild(meterWrap);

    const pivotX = w * 0.5;
    const pivotY = 26;
    const poleLen = Math.min(220, swingAreaH - 115);
    const swingAmp = 0.55;
    const swingFreq = 2.4;

    let phase = "swinging";
    let swingVisible = true;
    let wonRound = false;
    let swingAngle = 0;
    let swingTime = 0;

    let charFootX = pivotX;
    let charFootY = pivotY + poleLen;
    let exitVx = 0;
    let exitVy = 0;
    let fallVy = 0;

    const targetFootX = w * 0.5;
    const targetFootY = Math.min(swingAreaH - 8, pivotY + poleLen + 24);

    let needlePos = 15;
    let needleDir = 1;
    let safePos = 55;
    let safeDir = -1;

    mountChar("idle", false);

    const lockAttempt = () => {
      if (phase !== "swinging") return;
      lockBtn.disabled = true;

      const angularVel = swingAmp * swingFreq * Math.cos(swingTime);
      const moveDirX = angularVel >= 0 ? 1 : -1;
      const faceLeft = moveDirX < 0;

      const hitSafe =
        needlePos >= safePos && needlePos <= safePos + safeWidthPct;
      wonRound = hitSafe;

      swingVisible = false;
      ctx.clearRect(0, 0, w, swingAreaH);
      mountChar("idle", faceLeft);

      phase = "exitingEdge";
      exitVx = moveDirX * 560;
      exitVy = -120;

      ui.statusBar.textContent = hitSafe
        ? "Chúc mừng bạn đã lấy được phần thưởng"
        : "Bạn đã ngã chỏng vó";
    };

    const resetSwingRound = () => {
      phase = "swinging";
      swingVisible = true;
      wonRound = false;
      swingTime = 0;
      swingAngle = 0;
      exitVx = 0;
      exitVy = 0;
      fallVy = 0;
      needlePos = 10;
      needleDir = 1;
      safePos = 50;
      safeDir = -1;
      lockBtn.disabled = false;
      ui.statusBar.textContent = "";
      ui.replayBtn.style.display = "none";
      ui.finishBtn.style.display = "none";
      mountChar("idle", false);
    };

    window.addEventListener("keydown", onKeyDown);
    lockBtn.addEventListener("click", lockAttempt);
    ui.replayBtn.addEventListener("click", resetSwingRound);
    ui.finishBtn.addEventListener("click", () =>
      completeAfterVideo(wonRound)
    );

    let lastTs = null;
    const loop = (ts) => {
      if (closed || videoPlaying) return;
      if (lastTs === null) lastTs = ts;
      const dt = Math.min(50, Math.max(0, ts - lastTs));
      lastTs = ts;

      const sec = dt / 1000;
      const charSize = activeCharCtrl ? activeCharCtrl.size : LARGE_SCALE * 24;

      if (phase === "swinging") {
        swingTime += sec * swingFreq;
        swingAngle = Math.sin(swingTime) * swingAmp;

        charFootX = pivotX + Math.sin(swingAngle) * poleLen;
        charFootY = pivotY + Math.cos(swingAngle) * poleLen;

        needlePos += needleDir * 68 * sec;
        if (needlePos >= 100) {
          needlePos = 100;
          needleDir = -1;
        } else if (needlePos <= 0) {
          needlePos = 0;
          needleDir = 1;
        }

        safePos += safeDir * 24 * sec;
        const maxSafeStart = 100 - safeWidthPct;
        if (safePos >= maxSafeStart) {
          safePos = maxSafeStart;
          safeDir = -1;
        } else if (safePos <= 0) {
          safePos = 0;
          safeDir = 1;
        }
      } else if (phase === "exitingEdge") {
        exitVy += 260 * sec;
        charFootX += exitVx * sec;
        charFootY += exitVy * sec;

        const leftEdgeOut = charFootX + charSize / 2 < 0;
        const rightEdgeOut = charFootX - charSize / 2 > w;
        if (leftEdgeOut || rightEdgeOut) {
          phase = "droppingFromTop";
          charFootX = targetFootX;
          charFootY = 0;
          fallVy = 240;
          mountChar(wonRound ? "win" : "die", false);
        }
      } else if (phase === "droppingFromTop") {
        fallVy = Math.min(620, fallVy + 820 * sec);
        charFootX = targetFootX;
        charFootY += fallVy * sec;

        if (charFootY >= targetFootY) {
          charFootY = targetFootY;
          phase = "landed";
          ui.replayBtn.style.display = "inline-block";
          ui.finishBtn.style.display = "inline-block";
        }
      }

      needle.style.left = `calc(${needlePos}% - 2px)`;
      safeZone.style.left = `${safePos}%`;

      ctx.clearRect(0, 0, w, swingAreaH);
      if (swingVisible && phase === "swinging") {
        const endX = pivotX + Math.sin(swingAngle) * poleLen;
        const endY = pivotY + Math.cos(swingAngle) * poleLen;

        ctx.save();
        ctx.strokeStyle = "#ffd54f";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(pivotX, pivotY);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(endX - 36, endY);
        ctx.lineTo(endX + 36, endY);
        ctx.stroke();

        ctx.fillStyle = "#ffca28";
        ctx.beginPath();
        ctx.arc(pivotX, pivotY, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (activeCharCtrl) {
        activeCharCtrl.step(dt);
        const sz = activeCharCtrl.size;
        activeCharCtrl.el.style.left = `${charFootX - sz / 2}px`;
        activeCharCtrl.el.style.top = `${charFootY - sz}px`;
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
  });
}

export function installStage7Minigames() {
  window.Stage7Minigames = {
    ...(window.Stage7Minigames || {}),
    nemCon: playNemConMinigame,
    danhDu: playDanhDuMinigame,
    showFolkVideo: showStage7FolkVideo
  };
  return window.Stage7Minigames;
}