// stage6_quest.js

const STAGE6_BOXES = [
  {
    head: "[Ẩm thực phương Bắc]",
    text: "Do có nguồn gốc di cư từ phương Bắc xuống, ẩm thực nhóm cư dân này sử dụng nhiều gia vị mang tính ấm nóng, dùng nhiều dầu mỡ như xào khan (xào rau củ với mỡ, không có thịt cá), chiên (rán), nấu, quay hoặc hầm cách thủy."
  },
  {
    head: "[Hương vị núi rừng Tây Bắc]",
    text: "Sống giữa núi rừng Tây Bắc, bạn kết hợp thêm cách chế biến nướng, luộc, gỏi với các món chua, cay, đắng đặc trưng như chẻo, nậm pịa, cá chua, uống rượu cần (nấu rượu), chè Shan tuyết và ăn trầu nhuộm răng đen."
  }
];

const stage6QuestState = {
  boxIndex: 0,
  closed: false,
  token: 0
};

let stageRef = null;
let getStateRef = null;
let onCompleteCb = null;

export function setStage6OnComplete(cb) {
  onCompleteCb = typeof cb === "function" ? cb : null;
}
function getHost() {
  if (typeof getStateRef === "function") {
    const s = getStateRef();
    if (s && s.stage) return s.stage;
  }
  return stageRef || document.body;
}

function renderStage6Box(box) {
  const cur = STAGE6_BOXES[stage6QuestState.boxIndex];
  if (!cur || !box) return;

  const headEl = box.querySelector(".stage6-tb-head");
  const textEl = box.querySelector(".stage6-tb-text");
  const hintEl = box.querySelector(".stage6-tb-hint");

  if (headEl) headEl.textContent = cur.head || "";
  if (textEl) textEl.textContent = cur.text || "";
  if (hintEl) {
    hintEl.textContent =
      stage6QuestState.boxIndex < STAGE6_BOXES.length - 1
        ? "Nhấn vào bảng để sang box 2"
        : "Nhấn vào bảng để đóng";
  }

  box.style.animation = "none";
  void box.offsetWidth;
  box.style.animation = "";
}

export function resetStage6Quest() {
  stage6QuestState.boxIndex = 0;
  stage6QuestState.closed = false;
  stage6QuestState.token += 1;
  document.getElementById("stage6-left-textbox")?.remove();
}

export function ensureStage6LeftTextbox(stateObj, stageEl) {
  if (stateObj) getStateRef = () => stateObj;
  if (stageEl) stageRef = stageEl;

  if (stage6QuestState.closed) return;

  const host = getHost();
  if (!host) return;

  let box = document.getElementById("stage6-left-textbox");
  if (!box) {
    const currentToken = stage6QuestState.token;

    box = document.createElement("div");
    box.id = "stage6-left-textbox";
    box.className = "tb-box";
    Object.assign(box.style, {
      display: "block",
      position: "absolute",
      top: "24px",
      left: "24px",
      width: "min(440px, 42vw)",
      zIndex: "60",
      cursor: "pointer",
      fontFamily: '"Courier New", Courier, monospace'
    });

    const headEl = document.createElement("div");
    headEl.className = "stage6-tb-head";
    Object.assign(headEl.style, {
      fontWeight: "700",
      fontSize: "15px",
      marginBottom: "6px"
    });

    const textEl = document.createElement("p");
    textEl.className = "TB-p stage6-tb-text";
    Object.assign(textEl.style, {
      margin: "0",
      fontSize: "13.5px",
      lineHeight: "1.5"
    });

    const hintEl = document.createElement("span");
    hintEl.className = "hint stage6-tb-hint";

    box.appendChild(headEl);
    box.appendChild(textEl);
    box.appendChild(hintEl);

    box.addEventListener("click", () => {
      if (currentToken !== stage6QuestState.token) return;
      stage6QuestState.boxIndex += 1;
      if (stage6QuestState.boxIndex < STAGE6_BOXES.length) {
        renderStage6Box(box);
      } else {
        stage6QuestState.closed = true;
        box.remove();
        if (typeof onCompleteCb === "function") {onCompleteCb();}
      }
    });

    host.appendChild(box);
    renderStage6Box(box);
  }
}
