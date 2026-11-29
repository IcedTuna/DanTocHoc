// --- DOM Elements ---
export const dom = {
  stage1Character: document.getElementById("stage1-character"),
  stage1: document.getElementById("stage1"),
  stage2: document.getElementById("stage2"),
  stage2Character: document.getElementById("stage2-character"),
  stage3: document.getElementById("stage3"),
  stage3Character: document.getElementById("stage3-character"),
  stage4Cutscene: document.getElementById("stage4-cutscene"),
  stage4Character: document.getElementById("stage4-character-cutscene"),

  party: document.getElementById("cutscene-party"),
  buffalo: document.getElementById("buffalo"),
  exclamation: document.getElementById("exclamation"),
  textbox: document.getElementById("Textbox"),
  tbBtn: document.getElementById("TB-btn"),
  textbox1: document.getElementById("Textbox1"),
  textbox2: document.getElementById("Textbox2"),
  textbox3: document.getElementById("Textbox3"),
  npcCrowd: document.getElementById("npc-crowd"),
  notificationContainer: document.getElementById("region-notification-container"),
  mapObject: document.getElementById("map-object"),

  stage3Trans: document.getElementById("stage3-trans"),
  s3TransText: document.getElementById("s3-trans-text"),
  s3TransHead: document.getElementById("s3-trans-head"),
};

// --- Sprite & Physics Config ---
export const SPRITE_CFG = {
  frameSize: 24,
  defaultScale: 8,
  columns: 8,
  buffaloGap: 0,
  speed: 100,
  knockbackDuration: 250,
  knockbackDistX: 24,
  knockbackHeight: 18
};

// --- Mutable Runtime State ---
export const state = {
  onScale: SPRITE_CFG.defaultScale,
  displaySize: SPRITE_CFG.frameSize * SPRITE_CFG.defaultScale,

  stage: dom.stage1,
  character: dom.stage1Character,
  gamePhase: "stage1",
  lastTime: 0,

  posX: 0,
  posY: 0,
  targetX: 0,
  targetY: 0,
  keys: {},

  isCutsceneMoving: false,
  isKnockingBack: false,
  knockbackTimer: 0,
  kbStartX: 0,
  kbStartY: 0,

  currentAnimation: "idle",
  currentFrame: 0,
  frameTimer: 0,
  facingLeft: false,

  currentActiveRegion: null,
  activeRegionPopup: null,
  mapSvgDoc: null,
  svgPaths: [],

  stage3TransStep: 0,
  stage3TransLines: [],
  activeTrans: null
};