const work = [
  [
    1,
    "MiniCurl Pro",
    "從 TCP Socket 建立連線，送出 HTTP/1.1 請求，查看伺服器回傳的標頭與內容。",
    "terminal",
    "Python TLS HTTP 網路",
  ],
  [
    2,
    "NQU Campus Hub",
    "切換學生、教師和管理員的身分，體驗選課與成績管理。",
    "campus",
    "校務系統 大學",
  ],
  [
    3,
    "WiFi Lab",
    "調整競爭視窗，觀察多台裝置如何等待、傳送封包，並在碰撞後重新嘗試。",
    "wifi",
    "CSMA/CA 無線網路",
  ],
  [
    "3-1",
    "Sonora 音樂播放器",
    "用歌名、心情或 YouTube 連結建立 10 首歌的播放清單。播完後，由 YouTube Music 電台接續推薦。AI 搜尋限台灣 IP。",
    "sonora",
    "YouTube Music AI 歌單 3-1 HW03-1 播放器",
    "hw3/hw3-1",
  ],
  [
    4,
    "Git 分支與 Fork",
    "比較母專案的 main 和 testbranch，再查看自己的 Fork 如何保留獨立的修改。",
    "git",
    "GitHub 母專案 子專案 testbranch",
  ],
  [
    6,
    "DeployLog",
    "網頁示範版在瀏覽器中記錄部署、重試與回滾。完整的容器版請依 GitHub 說明啟動。",
    "box",
    "容器 PostgreSQL Nginx",
  ],
  [
    7,
    "今日任務",
    "新增、完成或刪除任務。這個靜態版本會將清單儲存在目前的瀏覽器。",
    "tasks",
    "Node.js 測試 Playwright",
  ],
  [
    8,
    "Cloudflare DNS 設定",
    "記錄 4shain.dpdns.org 的 A、Tunnel 和 Worker 設定。截圖經 AI 遮蔽處理，已隱藏 IP 與 Tunnel 名稱。",
    "dns",
    "網域 DNS Cloudflare Worker",
  ],
  [
    10,
    "WiFi Lab 模擬器",
    "透過封包動畫與事件重播，逐步觀察 CSMA/CA 如何協調無線傳輸。",
    "waves",
    "套件 JS JSR 無線網路",
  ],
  [
    12,
    "從 LLM API 到 AI Agent",
    "用 Python 串接語言模型，從第一次 API 呼叫開始，逐步加入工具、記憶與檢索。",
    "brain",
    "人工智慧 RAG",
  ],
  [
    13,
    "Lean 數學證明",
    "從德摩根律出發，對照 minilib 的原始碼，逐步拆解 Lean 4 的形式化證明。",
    "lean",
    "AI 邏輯",
  ],
];

const highlights = [
  [
    "TCP / TLS",
    "手動組合 HTTP 請求，再解析伺服器傳回的位元組。",
    "先看請求行與 Host 欄位，再對照回應的狀態碼。HTTPS 會先在 TCP 連線上建立 TLS 通道。",
  ],
  [
    "選課與成績",
    "用同一份課程資料串連三種角色的操作。",
    "先以學生身分選課，接著換到教師工作台，檢查修課名單與成績如何連動。",
  ],
  [
    "CSMA/CA",
    "比較競爭視窗大小對退避、碰撞與公平性的影響。",
    "固定裝置數量，分別用小視窗和大視窗跑一次實驗。觀察碰撞次數降低時，等待時間有沒有跟著改變。",
  ],
  [
    "YouTube Music",
    "從一首喜歡的歌出發，或讓 AI 挑些平常沒聽過的歌。",
    "試著連續搜尋兩次「給我特別的」，比較兩份歌單。再貼上歌曲連結，確認第一首和指定版本相同。",
  ],
  [
    "版本控制",
    "分支和 Fork 都能讓開發者獨立修改程式，差別在哪裡？",
    "先對照母專案的兩個分支，觀察網址中的分支名稱。再打開子專案，確認儲存庫的擁有者如何改變。",
  ],
  [
    "Docker",
    "用 Nginx、Python API 和 PostgreSQL 分工管理部署紀錄。",
    "試著重試一筆失敗紀錄，再查看歷史。靜態示範把操作存在瀏覽器裡，實際部署則由 API 寫入資料庫。",
  ],
  [
    "Node.js 測試",
    "用單元、系統與端對端測試檢查同一項操作。",
    "輸入一筆任務，勾選完成後重新整理。靜態頁用瀏覽器保留清單，原始 Node.js 版本則由伺服器管理。",
  ],
  [
    "DNS 紀錄",
    "從 DNS 記錄找出作品集的入口。",
    "查看最後一列，se.4shain.dpdns.org 對應到 shain120-se-portfolio，類型為 Worker。",
  ],
  [
    "套件與重播",
    "將無線網路模擬核心封裝成網頁和命令列都能用的套件。",
    "從封包重播找出兩台裝置同時傳送的時刻，再看它們各自選擇的下一次退避時間。",
  ],
  [
    "工具呼叫",
    "讓模型透過工具取得資料，完成書店庫存與計價任務。",
    "沿著書店範例看一次完整迴圈。模型提出工具呼叫，Python 執行查詢並回傳結果，再由模型組織答案。",
  ],
  [
    "形式化證明",
    "用 Lean 4 證明德摩根律，從兩個方向驗證等價關係。",
    "先假設 P 或 Q 不成立，分別證出 P 和 Q 都不成立。反過來，再對 P 或 Q 拆成兩種情況。",
  ],
];
const $ = (id) => document.getElementById(id);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const finder = $("finder"),
  lightbox = $("lightbox");
const scrollBehavior = () => (reduced.matches ? "instant" : "smooth");
const extraLinks = {
  4: [
    [
      "母專案 · main",
      "https://github.com/se-test-example1/git-example/tree/main",
    ],
    [
      "母專案分支 · testbranch",
      "https://github.com/se-test-example1/git-example/tree/testbranch",
    ],
    ["子專案 · Fork", "https://github.com/shain120/git-example"],
  ],
  6: [
    [
      "Docker 測試紀錄",
      "https://github.com/shain120/_se/actions/workflows/hw6-docker.yml",
    ],
  ],
  10: [["JSR 套件 · 1.0.0", "https://jsr.io/@shain120/csma-ca-lab@1.0.0"]],
};
const items = work.map(([n, title, desc, icon, tags, path], index) => {
  const kind = n === 4 || n === 8 || n >= 12 ? "notes" : "web";
  const week = "HW " + String(n).padStart(2, "0");
  const [topic, summary, guide] = highlights[index];
  const base =
    location.protocol === "file:"
      ? "https://shain120.github.io/_se/"
      : location.href;
  const docs =
    location.hostname === "se.4shain.dpdns.org"
      ? ""
      : kind === "web" && n !== 7
        ? "docs/"
        : "";
  const page = new URL(path ? path + "/" : `hw${n}/${docs}`, base).href;
  const source = "https://github.com/shain120/_se/tree/main/" + (path || "hw" + n);
  const preview =
    n === 4
      ? "portfolio/branches.svg"
      : n === 8
        ? "hw8/dns.png"
        : `portfolio/previews/hw${n}.jpg`;
  const card = document.createElement("article");
  card.className = "capsule";
  card.innerHTML = `<h3><button class="trigger" aria-expanded="false" aria-controls="work-${n}">
 <img alt="" src="portfolio/${icon}.svg" width="50" height="50">
 <span class="week">${week}</span><span class="title">${title}</span><span class="topic">${topic}</span>
 <span class="plus" aria-hidden="true"></span></button></h3>
 <div class="reveal" id="work-${n}" inert><div><div class="body">
 <div class="copy"><h4>${summary}</h4><p>${desc}</p>
 <details><summary>講解提示</summary><p>${guide}</p></details>
 <div class="links">
 ${(extraLinks[n] || []).map(([label, url]) => `<a href="${url}" target="_blank" rel="noopener"><b>${label}<svg><use href="#out"/></svg></b><small>${url.slice(8)}</small></a>`).join("")}
 <a href="${page}" target="_blank" rel="noopener"><b>${kind === "notes" ? "閱讀筆記" : "開啟網頁"}<svg><use href="#out"/></svg></b><small>${page.slice(8)}</small></a>
 <a href="${source}" target="_blank" rel="noopener"><b>查看 GitHub 原始檔<svg><use href="#out"/></svg></b><small>${source.slice(8)}</small></a></div></div>
 <button class="preview" aria-label="放大${title}截圖" aria-haspopup="dialog"><img loading="lazy" width="1280" height="800" src="${preview}" alt="${title} 網頁截圖"><span class="glass circle"><svg viewBox="0 0 24 24"><use href="#lens"/><path d="M6.5 10h7M10 6.5v7"/></svg></span></button>
 </div></div></div>`;
  $("projects").append(card);
  const trigger = card.querySelector(".trigger");
  function expand(open) {
    card.classList.toggle("expanded", open);
    trigger.setAttribute("aria-expanded", String(open));
    card.querySelector(".reveal").inert = !open;
  }
  trigger.onclick = () => expand(!card.classList.contains("expanded"));
  card.querySelector(".preview").onclick = () => {
    $("zoom").src = preview;
    $("zoom").alt = title + " 網頁截圖";
    lightbox.showModal();
  };
  const result = document.createElement("button");
  result.innerHTML = `<img src="portfolio/${icon}.svg" alt=""><span>${week}</span>${title}<svg aria-hidden="true" viewBox="0 0 20 20"><path d="m7 4 6 6-6 6"/></svg>`;
  $("results").append(result);
  const showWork = () => {
    if (finder.open) finder.close();
    filter("all");
    expand(true);
    trigger.focus({ preventScroll: true });
    card.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
  };
  result.onclick = showWork;
  const feature = document.querySelector(`[data-work="${n}"]`);
  if (feature) feature.onclick = showWork;
  return {
    n,
    kind,
    card,
    result,
    text: `hw${n} ${title} ${desc} ${tags} ${topic} ${summary}`.toLowerCase(),
  };
});

// Move a single reflection. The backdrop and the layout of the list stay fixed.
const projects = $("projects");
let activeCard = null;
let lightFrame;
function illuminate(event) {
  cancelAnimationFrame(lightFrame);
  lightFrame = requestAnimationFrame(() => {
    const scrolling = event.type === "scroll";
    const x = scrolling ? innerWidth / 2 : event.clientX;
    const y = scrolling ? innerHeight / 2 : event.clientY;
    const target = scrolling ? document.elementFromPoint(x, y) : event.target;
    const card =
      !reduced.matches && event.type !== "pointerleave"
        ? target?.closest(".capsule")
        : null;
    if (activeCard !== card) {
      activeCard?.classList.remove("lit");
      activeCard = card;
      card?.classList.add("lit");
    }
    if (!card) return;
    const bounds = card.getBoundingClientRect();
    const ratio = (x - bounds.left) / bounds.width;
    const offset = (y - bounds.top) / bounds.height;
    const light = scrolling ? 1 - offset : ratio;
    card.style.setProperty("--light-x", light * 100 + "%");
    card.style.setProperty("--light-y", y - bounds.top + "px");
    card.style.setProperty("--lift-x", (ratio - 0.5) * 12 + "px");
  });
}
for (const type of ["pointermove", "pointerdown", "pointerleave"]) {
  projects.addEventListener(type, illuminate, { passive: true });
}
window.addEventListener("scroll", illuminate, { passive: true });
// The selector's position and velocity are in segments, independent of viewport width.
const switcher = document.querySelector(".switcher");
const selection = switcher.querySelector(".selection");
const sections = [...switcher.querySelectorAll("button")];
const last = sections.length - 1;
const clamp = (x) => Math.max(0, Math.min(last, x));
let position = 0,
  velocity = 0,
  target = 0,
  tick = 0,
  previousTime = 0;
let drag,
  dragged = false,
  destination = null;

function paint() {
  selection.style.transform = `translate3d(${position * 100}%,0,0)`;
  selection.style.setProperty("--sheen", 20 + position * 30 + "%");
}
function spring(now) {
  // Short substeps keep the spring stable after a dropped frame.
  let dt = Math.min(0.05, (now - previousTime) / 1000);
  previousTime = now;
  while (dt > 0) {
    const step = Math.min(1 / 120, dt);
    velocity += (625 * (target - position) - 42 * velocity) * step;
    position += velocity * step;
    dt -= step;
  }
  if (Math.abs(target - position) < 0.001 && Math.abs(velocity) < 0.02) {
    position = target;
    velocity = tick = 0;
  } else tick = requestAnimationFrame(spring);
  paint();
}
function selectSection(index) {
  target = index;
  sections.forEach((button, i) => {
    if (i === index) button.setAttribute("aria-current", "location");
    else button.removeAttribute("aria-current");
  });
  if (reduced.matches) {
    cancelAnimationFrame(tick);
    position = target;
    velocity = tick = 0;
    paint();
  } else if (!tick && (position !== target || velocity)) {
    previousTime = performance.now();
    tick = requestAnimationFrame(spring);
  }
}
function navigate(index) {
  selectSection(index);
  destination = "onscrollend" in window ? index : null;
  const opts = { behavior: scrollBehavior() };
  if (index === 0) window.scrollTo({ ...opts, top: 0 });
  else $(sections[index].dataset.section).scrollIntoView(opts);
}
function syncSection() {
  if (drag || destination !== null) return;
  const bottom =
    scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
  const index =
    bottom || $("course").getBoundingClientRect().top < innerHeight * 0.4
      ? 2
      : $("collection").getBoundingClientRect().top < innerHeight * 0.45
        ? 1
        : 0;
  if (index !== target) selectSection(index);
}
function followPage(event) {
  if (event?.defaultPrevented) return;
  destination = null;
  syncSection();
}
window.addEventListener("scroll", syncSection, { passive: true });
for (const type of ["scrollend", "wheel", "touchstart", "keydown", "resize"]) {
  window.addEventListener(type, followPage, { passive: true });
}
syncSection();

sections.forEach((button, index) => {
  button.onclick = (e) => {
    if (!dragged || e.detail === 0) navigate(index);
  };
  button.onkeydown = (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const next = clamp(index + (event.key === "ArrowRight" ? 1 : -1));
    sections[next].focus({ preventScroll: true });
    navigate(next);
  };
});
switcher.onpointerdown = (e) => {
  if (!e.isPrimary || e.button !== 0) return;
  dragged = false;
  if (reduced.matches) return;
  e.target.setPointerCapture(e.pointerId);
  drag = {
    id: e.pointerId,
    start: e.clientX,
    x: e.clientX,
    time: e.timeStamp,
    width: selection.offsetWidth,
  };
};
switcher.onpointermove = (e) => {
  if (drag?.id !== e.pointerId) return;
  const dx = e.clientX - drag.start;
  if (!dragged && Math.abs(dx) < 4) return;
  if (!dragged) {
    cancelAnimationFrame(tick);
    tick = 0;
    drag.origin = position;
    dragged = true;
  }
  const raw = drag.origin + dx / drag.width;
  position = clamp(raw) + 0.08 * Math.tanh(raw - clamp(raw));
  const speed =
    (((e.clientX - drag.x) / drag.width) * 1000) /
    Math.max(8, e.timeStamp - drag.time);
  velocity = 0.6 * velocity + 0.4 * Math.max(-8, Math.min(8, speed));
  drag.x = e.clientX;
  drag.time = e.timeStamp;
  paint();
};
switcher.onpointerup =
  switcher.onpointercancel =
  switcher.onlostpointercapture =
    (e) => {
      if (drag?.id !== e.pointerId) return;
      const held = e.timeStamp - drag.time > 80;
      drag = null;
      if (!dragged) return;
      if (held) velocity = 0;
      if (e.type === "pointerup")
        navigate(Math.round(clamp(position + velocity * 0.07)));
      else selectSection(target);
    };
reduced.addEventListener("change", () => {
  drag = null;
  selectSection(target);
  activeCard?.classList.remove("lit");
  activeCard = null;
});
for (const panel of [finder, lightbox]) {
  panel.querySelector(".close").onclick = () => panel.close();
  panel.onclick = (e) => {
    if (e.target === panel) panel.close();
  };
}
function filter(kind) {
  $("kind").value = kind;
  for (const item of items)
    item.card.hidden = kind !== "all" && kind !== item.kind;
  followPage();
}
$("kind").onchange = (e) => filter(e.target.value);
$("home").onclick = $("top").onclick = () => navigate(0);
document.querySelector(".browse").onclick = () => navigate(1);
$("q").oninput = () => {
  const q = $("q").value.toLowerCase().trim();
  const n = q.match(/^(?:hw|第)?\s*(\d+)\s*週?$/);
  for (const item of items)
    item.result.hidden = n
      ? item.n !== Number(n[1])
      : !q.split(/\s+/).every((s) => item.text.includes(s));
  const count = items.filter((i) => !i.result.hidden).length;
  $("matches").textContent = q ? `搜尋結果 · ${count} 份` : "全部作業";
  $("empty").hidden = count > 0;
};
$("search").onclick = () => {
  $("q").value = "";
  $("q").oninput();
  finder.showModal();
};
document.addEventListener("keydown", (e) => {
  if (
    (e.ctrlKey || e.metaKey) &&
    e.key.toLowerCase() === "k" &&
    !lightbox.open
  ) {
    e.preventDefault();
    if (!finder.open) $("search").click();
    else $("q").focus();
  }
  if (
    finder.open &&
    e.target === $("q") &&
    e.key === "Enter" &&
    !e.isComposing
  ) {
    e.preventDefault();
    items.find((i) => !i.result.hidden)?.result.click();
  }
});
