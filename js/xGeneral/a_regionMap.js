import { dom, state } from "../state.js";
export const regionInfo = {
  "vung-nui-phia-bac": { title: "Vùng núi phía Bắc", terrain: "Núi cao, sườn núi" },
  "dong-bang-song-hong": { title: "Đồng bằng Sông Hồng", terrain: "Thung lũng, đồi núi thấp, và đồng bằng châu thổ ven sông" },
  "bac-trung-bo": { title: "Bắc Trung Bộ", terrain: "Đồng bằng ven biển" },
  "tay-nguyen": { title: "Tây Nguyên đá Bazan", terrain: "Đồ núi Tây Nguyên Bazan" },
  "duyen-hai": { title: "Duyên hải miền Trung", terrain: "Đồng bằng ven biển" },
  "dong-nam-bo": { title: "Đông Nam Bộ", terrain: "Đất đỏ bazan, bán bình nguyên" },
  "dong-bang-song-cuu-long": { title: "Đồng bằng Sông Cửu Long", terrain: "đồng bằng châu thổ" },
  "hoang-sa": { title: "Quần đảo Hoàng Sa", terrain: "Quần đảo san hô ngoài khơi" },
  "truong-sa": { title: "Quần đảo Trường Sa", terrain: "Quần đảo, rạn san hô biển Đông" }
};
let onRegionConfirmCallback = null;
export function updateRegionPopup(regionId) {
  if (state.activeRegionPopup) {
    const popupToRemove = state.activeRegionPopup;
    state.activeRegionPopup = null;
    popupToRemove.dataset.leaving = "1";
    popupToRemove.classList.remove("is-visible");
    setTimeout(() => {
      if (popupToRemove.dataset.leaving === "1") popupToRemove.remove();
    }, 250);
  }

  if (!regionId) return;
  if (dom.textbox3) dom.textbox3.style.display = "none";

  const info = regionInfo[regionId] || {
    title: regionId.replace(/-/g, " "),
    terrain: "Đang cập nhật địa hình"
  };

  const popup = document.createElement("div");
  popup.className = "tb-box region-popup";
  popup.style.display = "block";
  popup.innerHTML = `
    <p class="region-title">${info.title}</p>
    <p class="region-terrain">Địa hình: ${info.terrain}</p>
    <button type="button" class="region-select-btn">Chọn bắt đầu ở đây -></button>
  `;

  popup.querySelector("button").addEventListener("click", () => {
    if (typeof onRegionConfirmCallback === "function") {
      onRegionConfirmCallback(regionId, info);
    }
  });

  dom.notificationContainer.appendChild(popup);
  state.activeRegionPopup = popup;

  requestAnimationFrame(() => requestAnimationFrame(() => popup.classList.add("is-visible")));
}
export function checkCharacterRegion() {
  if (state.gamePhase !== "stage2" || !state.mapSvgDoc || state.svgPaths.length === 0) return;

  const gameRect = state.stage.getBoundingClientRect();
  const screenPoint = state.mapSvgDoc.documentElement.createSVGPoint();
  screenPoint.x = gameRect.left + state.posX + state.displaySize / 2;
  screenPoint.y = gameRect.top + state.posY + state.displaySize / 2;

  let detectedRegionId = null;
  for (const path of state.svgPaths) {
    const matrix = path.id && typeof path.isPointInFill === "function" ? path.getScreenCTM() : null;
    if (matrix && path.isPointInFill(screenPoint.matrixTransform(matrix.inverse()))) {
      detectedRegionId = path.id;
      break;
    }
  }

  if (detectedRegionId !== state.currentActiveRegion) {
    state.currentActiveRegion = detectedRegionId;
    updateRegionPopup(detectedRegionId);
  }
}
export function getSvgPathCenter(containerEl, mapObjEl, pathId) {
  const svgDoc = mapObjEl ? mapObjEl.contentDocument : null;
  if (!svgDoc) return null;

  const targetPath = svgDoc.getElementById(pathId);
  if (!targetPath) return null;

  const bbox = targetPath.getBBox();
  const svgPoint = svgDoc.documentElement.createSVGPoint();
  svgPoint.x = bbox.x + bbox.width / 2;
  svgPoint.y = bbox.y + bbox.height / 2;

  const ctm = targetPath.getScreenCTM();
  if (!ctm) return null;
  const screenPt = svgPoint.matrixTransform(ctm);

  const containerRect = containerEl.getBoundingClientRect();
  return {
    x: screenPt.x - containerRect.left - state.displaySize / 2,
    y: screenPt.y - containerRect.top - state.displaySize / 2
  };
}
export function initRegionMap(onConfirmRegion) {
  onRegionConfirmCallback = onConfirmRegion;
  if (!dom.mapObject) return;

  dom.mapObject.addEventListener("load", () => {
    state.mapSvgDoc = dom.mapObject.contentDocument;
    if (state.mapSvgDoc) {
      state.svgPaths = state.mapSvgDoc.querySelectorAll("path");
      checkCharacterRegion();
    }
  });
}
