// js/boxRenderer.js
export const LINE_GROUPS = {
  "stage4-post-harvest": [
    {
      head: "Thực phẩm thường ngày",
      text: "Đây là các món thường xuất hiện trong sinh hoạt hằng ngày: gạo tẻ, cá (số lượng lớn = chính), măng, rau rừng, đậu, cua, ốc."
    },
    {
      head: "Món lễ tết & tiếp khách",
      text: "Các món đặc biệt dùng để lễ tết, tiếp khách: gạo nếp (xôi), thịt gà, vịt, lợn."
    }
  ],
  "stage5-intro": [
    {
      head: "[Miêu tả nhà sàn]",
      text: "Nhà sàn lợp lá cọ (chống ẩm thấp, lũ lụt, thú dữ); riêng nhà nhánh Thái Đen có mái cong hình mai rùa gắn khau cút và kèo đôi én (xinh dúa) mang biểu tượng phồn thực. Dưới gầm sàn là nơi nhốt trâu, bò, ngựa (sức kéo/vận chuyển) và cất nông cụ; bước lên sàn là không gian rộng thoáng dùng bếp lửa ở trung tâm gian chính để nấu nướng và sưởi ấm.",
      hint: "Nhấn A / D để di chuyển và tắt bảng"
    }
  ],
  "stage5-stair": [
    {
      head: "[Phát hiện ra chế độ phụ quyền]",
      text: "Bạn nhận ra nhà có 2 cầu thang riêng cho nam và nữ; gian đầu đặt bàn thờ tổ tiên và tiếp khách chỉ dành cho nam giới (cấm kỵ phụ nữ), còn gian cuối đặt bếp lửa dành cho phụ nữ."
    }
  ],
  "stage4-intro": [
    "Các bạn đã định cư ở vùng đất mới",
    "người dân sinh sống thành làng, cùng nhau làm thủy lợi..."
  ],
  "stage4-canal": [
    "Để dẫn nước vào ruộng, một hộ không thể tự đắp đập mà cả cộng đồng phải hợp sức làm hệ thống mương, phai, lái, lìn, từ đó kết nối các tiểu gia đình phụ quyền thành bản và mường."
  ],
  "stage4-rain": ["Trời đột nhiên đổ mưa..."]
};

const POSITION_STYLES = {
  "top-center": {
    top: "24px",
    left: "50%",
    transform: "translateX(-50%)",
    alignItems: "center"
  },
  "top-left": {
    top: "24px",
    left: "24px",
    alignItems: "flex-start"
  },
  "top-right": {
    top: "24px",
    right: "24px",
    alignItems: "flex-end"
  },
  "bottom-center": {
    bottom: "36px",
    left: "50%",
    transform: "translateX(-50%)",
    alignItems: "center"
  },
  "center": {
    top: "50%",
    left: "50%",
    transform: "translate(-50%, -50%)",
    alignItems: "center"
  }
};

function createSummaryUlBox(inventory) {
  const box = document.createElement("div");
  box.className = "tb-box";
  box.style.display = "block";
  box.style.width = "min(290px, 34vw)";

  const title = document.createElement("div");
  title.textContent = "Túi đồ thu hoạch";
  title.style.fontWeight = "700";
  title.style.marginBottom = "8px";
  box.appendChild(title);

  const ul = document.createElement("ul");
  ul.style.margin = "0";
  ul.style.paddingLeft = "18px";

  const entries = inventory ? [...inventory.entries()] : [];
  if (!entries.length) {
    const li = document.createElement("li");
    li.textContent = "Chưa có vật phẩm";
    ul.appendChild(li);
  } else {
    for (const [item, qty] of entries) {
      const li = document.createElement("li");
      li.textContent = `${item} x${qty}`;
      ul.appendChild(li);
    }
  }

  box.appendChild(ul);
  return box;
}

export function renderBoxes({
  host = document.body,
  groupKey,
  lines,
  style = "wood", // "wood" | "dark"
  position = "bottom-center", // "top-left" | "top-right" | "bottom-center" | "top-center" | "center"
  mode = "click", // "click" | "time"
  duration = 3000,
  gap = 400,
  lastHint = "Hãy nhấn bất cứ đâu để kết thúc",
  summaryInventory = null,
  isValid = () => true,
  onDone = null
}) {
  const list = Array.isArray(lines) ? lines : LINE_GROUPS[groupKey] || [];
  const emptyPromise = Promise.resolve();
  if (!host || !list.length) {
    onDone?.();
    return { promise: emptyPromise, close: () => {} };
  }

  const wrapper = document.createElement("div");
  wrapper.className = "box-renderer-layer";
  Object.assign(wrapper.style, {
    position: "absolute",
    zIndex: "65",
    display: "flex",
    flexDirection: "column",
    gap: "12px",
    ...(POSITION_STYLES[position] || POSITION_STYLES["bottom-center"])
  });

  // Nếu có túi đồ tóm tắt ở cuối quest thì gắn thêm 1 box <ul> cùng đợt
  let summaryBox = null;
  if (summaryInventory) {
    summaryBox = createSummaryUlBox(summaryInventory);
    summaryBox.style.position = "fixed";
    summaryBox.style.top = "24px";
    summaryBox.style.left = "24px";
    summaryBox.style.zIndex = "65";
    host.appendChild(summaryBox);
  }

  const box = document.createElement("div");
  box.style.display = "block";

  const headEl = document.createElement("div");
  headEl.style.fontWeight = "700";
  headEl.style.fontSize = "16px";
  headEl.style.marginBottom = "6px";

  const bodyEl = document.createElement("p");
  bodyEl.className = "TB-p";
  bodyEl.style.margin = "0";

  const hintEl = document.createElement("span");
  hintEl.className = "hint";
  if (mode === "time") hintEl.style.display = "none";

  if (style === "dark") {
    wrapper.style.zIndex = "200";
    wrapper.style.pointerEvents = "none";

    Object.assign(box.style, {
      width: "max-content",
      maxWidth: "min(88vw, 760px)",
      padding: "10px 20px",
      borderRadius: "8px",
      background: "rgba(15, 18, 22, 0.78)",
      border: "1px solid rgba(255, 255, 255, 0.18)",
      boxShadow: "0 8px 24px rgba(0, 0, 0, 0.45)",
      color: "#f5f2e9",
      fontFamily: '"Courier New", Courier, monospace',
      fontSize: "clamp(15px, 2vw, 21px)",
      fontWeight: "600",
      lineHeight: "1.45",
      textAlign: "center",
      pointerEvents: "none",
      opacity: "0",
      transform: "translateY(-8px) scale(0.92)",
      transition: "none"
    });

    bodyEl.style.fontSize = "inherit";
    bodyEl.style.fontWeight = "inherit";
    bodyEl.style.lineHeight = "inherit";
  } else {
    box.className = "tb-box";
    box.style.width = "min(520px, 86vw)";
    if (mode === "click") box.style.cursor = "pointer";
  }

  box.append(headEl, bodyEl, hintEl);
  wrapper.appendChild(box);
  host.appendChild(wrapper);

  let finished = false;
  let forceClose = null;

  const promise = new Promise((resolve) => {
    let idx = 0;
    let timerId = null;
    let gapTimerId = null;

    const cleanup = () => {
      if (finished) return;
      finished = true;
      clearTimeout(timerId);
      clearTimeout(gapTimerId);
      timerId = null;
      gapTimerId = null;
      wrapper.removeEventListener("click", onClick);
      wrapper.remove();
      summaryBox?.remove();
      onDone?.();
      resolve();
    };

    forceClose = cleanup;

    const animateDarkIn = () => {
      if (style !== "dark") return;
      box.style.transition = "none";
      box.style.opacity = "0";
      box.style.transform = "translateY(-8px) scale(0.92)";
      void box.offsetWidth;
      box.style.transition =
        "opacity 500ms ease, transform 500ms cubic-bezier(0.22, 1.35, 0.36, 1)";
      box.style.opacity = "1";
      box.style.transform = "translateY(0) scale(1)";
    };

    const animateDarkOut = (onAfterHide) => {
      if (style !== "dark") {
        onAfterHide();
        return;
      }
      box.style.transition = "opacity 400ms ease, transform 400ms ease";
      box.style.opacity = "0";
      box.style.transform = "translateY(-6px) scale(0.96)";
      gapTimerId = setTimeout(onAfterHide, 400);
    };

    const showStep = (i) => {
      if (finished) return;
      if (!isValid() || i >= list.length) {
        cleanup();
        return;
      }

      const item = typeof list[i] === "string" ? { text: list[i] } : list[i];
      headEl.textContent = item.head || "";
      headEl.style.display = item.head ? "block" : "none";

      if (item.html != null) {
        bodyEl.innerHTML = item.html;
      } else {
        bodyEl.textContent = item.text || "";
      }

      if (mode === "click") {
        hintEl.textContent =
          item.hint ||
          (i < list.length - 1
            ? "Hãy nhấn bất cứ đâu để tiếp tục"
            : lastHint);
      }

      if (style === "wood") {
        box.style.animation = "none";
        void box.offsetWidth;
        box.style.animation = "";
      } else if (style === "dark") {
        animateDarkIn();
      }

      if (mode === "time") {
        const hideDelay = style === "dark" ? Math.max(0, duration - 400) : duration;

        timerId = setTimeout(() => {
          if (finished || !isValid()) {
            cleanup();
            return;
          }

          animateDarkOut(() => {
            if (finished || !isValid()) {
              cleanup();
              return;
            }

            idx += 1;
            if (idx < list.length) {
              gapTimerId = setTimeout(() => {
                showStep(idx);
              }, gap);
            } else {
              cleanup();
            }
          });
        }, hideDelay);
      }
    };

    const onClick = () => {
      if (mode !== "click" || finished) return;
      if (!isValid()) {
        cleanup();
        return;
      }
      idx += 1;
      if (idx < list.length) {
        showStep(idx);
      } else {
        cleanup();
      }
    };

    if (mode === "click") {
      wrapper.addEventListener("click", onClick);
    }

    showStep(0);
  });

  return {
    promise,
    close: () => forceClose?.()
  };
}