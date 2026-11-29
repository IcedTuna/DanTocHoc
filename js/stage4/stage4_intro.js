// stage4/stage4_intro.js
import { state } from "../state.js";
import { renderBoxes } from "../xGeneral/d_boxRenderer.js";
import {
  buildStageWorld,
  clearVillageCrops,
  clearVillageCrowd,
  clearVillageBuffalos,
  sleep,
  getMapHost,
  EXTRA_MAP_URLS,
  RUONG_MAP_URL
} from "../xGeneral/c_stageMap.js";

// Re-export để các file khác nếu đang import từ stage4_intro.js vẫn hoạt động
export { EXTRA_MAP_URLS as STAGE4_EXTRA_MAP_URLS, RUONG_MAP_URL };

let activeNarrationHandle = null;
let introRunId = 0;

async function playNarrationGroup(host, groupName, isValid) {
  const targetHost = host || getMapHost("stage4-map-frame");
  if (!targetHost) return;

  activeNarrationHandle?.close();
  const handle = renderBoxes({
    host: targetHost,
    groupKey: `stage4-${groupName}`,
    style: "dark",
    position: "top-center",
    mode: "time",
    duration: 2600,
    gap: 450,
    isValid
  });
  activeNarrationHandle = handle;

  await handle.promise;
  if (activeNarrationHandle === handle) {
    activeNarrationHandle = null;
  }
}

export function resetStage4IntroState() {
  introRunId += 1;

  activeNarrationHandle?.close();
  activeNarrationHandle = null;

  clearVillageCrowd("stage4-npc-crowd");
  clearVillageCrops("stage4-crops");
  clearVillageBuffalos("stage4-buffalos");
}

export async function PlayStage4Intro(onComplete, options = {}) {
  const {
    mapUrls = EXTRA_MAP_URLS,
    skipAnimation = false
  } = options && typeof options === "object" && !("target" in options)
    ? options
    : {};

  const extraUrls = Array.isArray(mapUrls) && mapUrls.length
    ? mapUrls
    : EXTRA_MAP_URLS;

  const frame = getMapHost("stage4-map-frame");
  if (!frame) {
    if (typeof onComplete === "function") onComplete();
    return;
  }

  resetStage4IntroState();
  const currentRun = introRunId;
  const isStale = () =>
    currentRun !== introRunId || state.gamePhase !== "stage4-intro";

  await buildStageWorld({
    stageKey: "stage4",
    frameId: "stage4-map-frame",
    canvasId: "stage4-map-canvas",
    cropContainerId: "stage4-crops",
    crowdId: "stage4-npc-crowd",
    extraMapUrls: extraUrls,
    ruongMapUrl: RUONG_MAP_URL,
    spawnCrops: true,
    spawnBuffalos: false,
    runIntro: !skipAnimation,
    isStale,
    onIntroStart: async ({ host }) => {
      await playNarrationGroup(host, "intro", () => !isStale());
    },
    onCanalStage: async ({ host, spawnCanalCrowd }) => {
      spawnCanalCrowd({ rowDelay: 220 });
      await playNarrationGroup(host, "canal", () => !isStale());
      if (!isStale()) {
        await sleep(2000);
      }
    },
    onBeforeFinish: async () => {
      if (!isStale()) {
        await sleep(2000);
      }
    }
  });

  if (!isStale() && typeof onComplete === "function") {
    onComplete();
  }
}