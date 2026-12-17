const fmt = (x, n = 2) => (x == null ? "—" : x.toFixed(n));
const num = (x) => x.toLocaleString("en-US");
const word = {
  idle: "通道空閒",
  success: "傳輸成功",
  collision: "發生碰撞",
  ready: "等待開始",
};
const metrics = [
  ["throughput", "吞吐量", "Mbps", 2],
  ["success", "成功封包", "個", 0],
  ["collisionRate", "事件碰撞率", "%", 2],
  ["fairness", "Jain 公平性", "", 3],
];
let sim,
  trace = [],
  comparison = [],
  records = [],
  playing = false,
  frame = eventMs,
  stepping = false,
  replay = null,
  lastTick,
  raf,
  toastTimer;
const storageKey = "csma-ca-lab-v1";
const sessionKey = "csma-ca-current-v1";
let draft = null;
let restoring = true;
let preference;
let activePage = "lab";
const fields = ["speed", "events", "samples", "repeats"];

// A seed and event count reproduce the stations, PRNG and recent timeline.
// Save the live run separately from the user's named history entries.
function remember() {
  if (restoring) return;
  try {
    const values = Object.fromEntries(fields.map((id) => [id, $(id).value]));
    localStorage.setItem(
      sessionKey,
      JSON.stringify({
        config: sim.c,
        events: sim.events,
        draft,
        values,
        preference,
        activePage,
        comparison,
      }),
    );
    $("memoryWarning").hidden = sim.events <= 1e6;
    if (sim.events > 1e6)
      $("memoryWarning").textContent =
        "超過 100 萬次事件，重開後只會保留設定。";
  } catch {
    $("memoryWarning").hidden = false;
    $("memoryWarning").textContent = "瀏覽器無法儲存進度，關閉前請匯出 CSV。";
  }
}
function restore() {
  let state;
  try {
    const saved = JSON.parse(localStorage.getItem(sessionKey));
    if (
      saved &&
      saved.config &&
      Number.isSafeInteger(saved.events) &&
      saved.events >= 0
    ) {
      config(saved.config);
      state = saved;
    }
  } catch {
    /* Storage may be disabled or contain an incomplete write. */
  }
  if (!state) {
    reset({ stations: 8 }, 117);
  } else {
    reset(state.config, state.events <= 1e6 ? state.events : 0);
    draft = state.draft;
    for (const id of fields) {
      const el = $(id);
      const fallback = el.value;
      el.value = state.values?.[id] ?? fallback;
      if (!el.value || !el.validity.valid) el.value = fallback;
    }
    if (typeof state.preference === "boolean") theme(state.preference);
    const data = state.comparison;
    if (
      Array.isArray(data) &&
      data.length &&
      data.length <= WINDOWS.length &&
      data.every(
        (row) =>
          row &&
          WINDOWS.includes(row.cwMin) &&
          Number.isInteger(row.events) &&
          Number.isInteger(row.repeats) &&
          Object.values(row).every(
            (v) =>
              v === null ||
              Number.isFinite(v) ||
              v === "fixed" ||
              v === "binary",
          ) &&
          [
            "throughput",
            "sd",
            "collisionRate",
            "attemptCollisionRate",
            "drops",
          ].every((k) => Number.isFinite(row[k])) &&
          (row.fairness === null || Number.isFinite(row.fairness)),
      )
    ) {
      displayComparison(data);
    }
    if (["compare", "history"].includes(state.activePage))
      view(state.activePage);
  }
  restoring = false;
  remember();
}
for (const id of fields) $(id).addEventListener("change", remember);
function notify(message) {
  clearTimeout(toastTimer);
  $("toast").textContent = message;
  toastTimer = setTimeout(() => ($("toast").textContent = ""), 2800);
}
function describe(event) {
  const { kind, ids, slots } = event;
  if (kind === "idle") return `通道空閒 · 共同倒數 ${slots} 個時槽`;
  if (kind === "ready") return "按播放或單步開始實驗";
  const who =
    ids.length > 3 ? ids.length + " 台裝置" : "STA " + ids.map(pad).join("、");
  return who + (kind === "success" ? " 傳輸成功" : " 同時傳輸，發生碰撞");
}
function render() {
  const stats = sim.stats(),
    c = sim.c;
  $("summary").textContent =
    `${c.stations} 台裝置　·　CWmin ${c.cwMin}　·　${c.mode === "fixed" ? "固定視窗" : "指數退避"}　·　種子 ${c.seed}`;
  $("compareSummary").textContent =
    $("summary").textContent + "　·　CWmax " + c.cwMax;
  $("time").textContent = fmt(sim.elapsed / 1000, 3) + " ms";
  $("caption").className = sim.last.kind;
  $("caption").textContent = describe(sim.last);
  drawNetwork(sim, frame);
  $("metrics").innerHTML = metrics
    .map(
      ([key, title, unit, d]) =>
        `<div class="metric"><div><span>${title}</span><strong>${d ? fmt(stats[key], d) : num(stats[key])}<small>${unit}</small></strong></div></div>`,
    )
    .join("");
  $("numbers").innerHTML = [
    ["事件數", num(stats.events)],
    ["模擬時間", fmt(stats.elapsedUs / 1000, 3) + " ms"],
    ["空閒時槽", num(stats.idleSlots)],
    ["碰撞事件", num(stats.collision)],
    ["傳送嘗試", num(stats.attempts)],
    ["嘗試碰撞率", fmt(stats.attemptCollisionRate) + "%"],
    ["丟棄封包", num(stats.drops)],
  ]
    .map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`)
    .join("");
  $("count").textContent = num(sim.events) + " 次事件";
  $("devices").textContent = c.stations + " STA";
  $("from").textContent = trace.length ? "#" + num(trace[0].stats.events) : "";
  $("to").textContent = sim.events ? "#" + num(sim.events) : "";
  $("inspect").textContent = trace.length ? "點選色塊重播事件" : "尚無事件";
  $("track").innerHTML = trace
    .map(
      ({ event, stats }, i) =>
        `<button data-index="${i}" class="${event.kind}" aria-label="第 ${stats.events} 次，${describe(event)}"></button>`,
    )
    .join("");
  $("rows").innerHTML = sim.stations
    .map((st) => {
      const kind = sim.last.ids.includes(st.id) ? sim.last.kind : "idle";
      return `<tr><td>STA ${pad(st.id)}</td><td><span class="${kind}">${kind === "idle" ? (st.backoff ? "退避中" : "準備傳送") : word[kind]}</span></td>${[st.backoff, st.cw, st.retries, st.success, st.collisions, st.drops].map((n) => `<td>${n}</td>`).join("")}</tr>`;
    })
    .join("");
  listClients();
  $("save").disabled = !sim.events;
  remember();
}
function advance(n = 1) {
  if (n > 60) {
    sim.run(n - 60);
    trace = [];
  }
  for (let i = 0; i < Math.min(n, 60); i++) {
    const event = sim.step();
    // Keep just enough station state to replay a past event without advancing the PRNG.
    const stations = sim.stations.map(({ id, cw, backoff }) => ({
      id,
      cw,
      backoff,
    }));
    trace.push({ event, stats: sim.stats(), stations });
    if (trace.length > 60) trace.shift();
  }
}
function controls() {
  $("play").innerHTML = icon(playing ? "pause" : "play", 24);
  $("play").title = playing ? "暫停" : "播放";
  $("play").setAttribute("aria-label", $("play").title);
  $("state").textContent = replay
    ? "重播 #" + num(replay.stats.events)
    : playing
      ? "播放中"
      : stepping
        ? "單步執行"
        : "已暫停";
  $("state").classList.toggle("live", playing);
}
function pause() {
  cancelAnimationFrame(raf);
  playing = stepping = false;
  if (replay) {
    replay = null;
    $("track").querySelector("[aria-pressed]")?.removeAttribute("aria-pressed");
    $("caption").className = sim.last.kind;
    $("caption").textContent = describe(sim.last);
    $("time").textContent = fmt(sim.elapsed / 1000, 3) + " ms";
    drawNetwork(sim, frame);
  }
  controls();
}
function replayEvent(button) {
  const item = trace[button.dataset.index];
  if (!item) return;
  pause();
  replay = item;
  button.setAttribute("aria-pressed", "true");
  controls();
  $("caption").className = item.event.kind;
  $("caption").textContent = describe(item.event);
  $("time").textContent = fmt(item.stats.elapsedUs / 1000, 3) + " ms";
  drawNetwork({ last: item.event, stations: item.stations }, 0);
  const startTime = performance.now();
  const speed = Number($("speed").value);
  function preview(now) {
    if (replay !== item) return;
    const t = Math.max(0, now - startTime) * speed;
    showFrame(t);
    if (t >= eventMs + 500) pause();
    else raf = requestAnimationFrame(preview);
  }
  raf = requestAnimationFrame(preview);
}
function tick(now) {
  frame += Math.max(0, now - lastTick) * Number($("speed").value);
  lastTick = now;
  if (frame >= eventMs) {
    if (!playing) {
      frame = eventMs;
      showFrame(frame);
      pause();
      return;
    }
    advance();
    frame = 0;
    render();
  } else showFrame(frame);
  raf = requestAnimationFrame(tick);
}
function start(single) {
  pause();
  playing = !single;
  stepping = single;
  if (single || frame >= eventMs) {
    advance();
    frame = 0;
    render();
  }
  controls();
  lastTick = performance.now();
  raf = requestAnimationFrame(tick);
}
function reset(c, n = 0) {
  pause();
  sim = new Simulator(c);
  trace = [];
  frame = eventMs;
  advance(n);
  draft = null;
  comparison = [];
  $("chart").replaceChildren();
  $("results").hidden = true;
  render();
}
$("play").onclick = () => (playing ? pause() : start(false));
$("step").onclick = () => start(true);
$("reset").onclick = () => reset(sim.c);
for (const media of [narrow, reduced])
  media.onchange = () => {
    if (replay) pause();
    else drawNetwork(sim, frame);
  };
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
});
function inspect(e) {
  const item = trace[e.target.dataset.index];
  if (item)
    $("inspect").textContent =
      "#" + num(item.stats.events) + " · " + describe(item.event);
}
for (const name of ["pointerover", "focusin"])
  $("track").addEventListener(name, inspect);
$("track").onclick = (e) => {
  inspect(e);
  replayEvent(e.target);
};
$("track").onpointerleave = () => {
  $("inspect").textContent = trace.length ? "點選色塊重播事件" : "尚無事件";
};
function view(id) {
  pause();
  activePage = id;
  remember();
  for (const b of document.querySelectorAll("[data-view]")) {
    $(b.dataset.view).hidden = b.dataset.view !== id;
    if (b.dataset.view === id) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  }
  window.scrollTo(0, 0);
}
for (const b of document.querySelectorAll("[data-view]"))
  b.onclick = () => view(b.dataset.view);
function theme(dark) {
  document.documentElement.classList.toggle("dark", dark);
  $("theme").innerHTML = icon(dark ? "sun" : "moon");
}
theme(matchMedia("(prefers-color-scheme:dark)").matches);
$("theme").onclick = () => {
  preference = !document.documentElement.classList.contains("dark");
  theme(preference);
  remember();
};
for (const id of ["cwMin", "cwMax"]) {
  for (const w of WINDOWS) $(id).add(new Option(w, w));
  $(id).onchange = () => {
    $("cwMax").setCustomValidity(
      +$("cwMin").value > +$("cwMax").value ? "最大視窗不可小於初始視窗" : "",
    );
  };
}
for (const d of document.querySelectorAll("dialog")) {
  const close = document.createElement("button");
  close.className = "close icon";
  close.innerHTML = icon("close");
  close.setAttribute("aria-label", "關閉");
  close.onclick = () => d.close();
  d.append(close);
  d.setAttribute("aria-label", d.querySelector("h2").textContent);
}
for (const b of document.querySelectorAll("[data-dialog]"))
  b.onclick = () => {
    pause();
    if (b.dataset.dialog === "settings") {
      for (const k of Object.keys(DEFAULTS))
        $(k).value = draft?.[k] ?? sim.c[k];
      $("cwMax").onchange();
      $("discard").hidden = !draft;
    }
    $(b.dataset.dialog).showModal();
  };
$("config").oninput = () => {
  draft = Object.fromEntries(Object.keys(DEFAULTS).map((k) => [k, $(k).value]));
  $("discard").hidden = false;
  remember();
};
$("discard").onclick = () => {
  draft = null;
  for (const k of Object.keys(DEFAULTS)) $(k).value = sim.c[k];
  $("cwMax").onchange();
  $("discard").hidden = true;
  remember();
};
$("config").onsubmit = (e) => {
  e.preventDefault();
  const c = Object.fromEntries(
    Object.keys(DEFAULTS).map((k) => [
      k,
      k === "mode" ? $(k).value : Number($(k).value),
    ]),
  );
  reset(c);
  $("settings").close();
  notify("已套用實驗設定");
};
$("batchForm").onsubmit = (e) => {
  e.preventDefault();
  advance(+$("events").value);
  frame = eventMs;
  render();
  $("batch").close();
  notify("已新增 " + num(+$("events").value) + " 次事件");
};
function download(name, rows) {
  const url = URL.createObjectURL(
    new Blob(["\ufeff" + csv(rows)], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "wifi-" + name + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$("stationCsv").onclick = () =>
  download(
    "stations",
    sim.stations.map((st) => ({ ...sim.c, ...st })),
  );
$("sweepCsv").onclick = () => download("comparison", comparison);
$("sweepForm").onsubmit = async (e) => {
  e.preventDefault();
  const source = sim,
    n = +$("samples").value,
    r = +$("repeats").value,
    data = [];
  $("sweepBtn").disabled = true;
  $("results").hidden = true;
  $("chart").replaceChildren();
  try {
    for (const w of WINDOWS.filter((w) => w <= source.c.cwMax)) {
      $("sweepBtn").textContent = "計算 CW " + w;
      await new Promise((resolve) => setTimeout(resolve, 0));
      if (sim !== source) return;
      data.push({ ...sim.c, ...sweep(source.c, [w], n, r)[0] });
    }
    displayComparison(data);
    remember();
  } finally {
    $("sweepBtn").disabled = false;
    $("sweepBtn").textContent = "開始比較";
  }
};
function displayComparison(data) {
  comparison = data;
  const { events: n, repeats: r } = data[0];
  const max = Math.max(1, ...data.map((row) => row.throughput));
  $("chart").innerHTML = data
    .map(
      (row) =>
        `<div class="bar"><span>CW ${row.cwMin}</span><div><i style="width:${(row.throughput / max) * 100}%"></i></div><b>${fmt(row.throughput)} Mbps</b></div>`,
    )
    .join("");
  $("sweepRows").innerHTML = data
    .map(
      (row) =>
        "<tr>" +
        [
          row.cwMin,
          fmt(row.throughput),
          fmt(row.sd),
          fmt(row.collisionRate) + "%",
          fmt(row.attemptCollisionRate) + "%",
          fmt(row.fairness, 3),
          fmt(row.drops),
        ]
          .map((v) => "<td>" + v + "</td>")
          .join("") +
        "</tr>",
    )
    .join("");
  $("sweepNote").textContent =
    `每組 ${num(n)} 次事件，重複 ${r} 次。每組模擬時間可能不同。`;
  $("results").hidden = false;
}
let stored = true;
function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(records));
    stored = true;
  } catch {
    stored = false;
  }
  historyView();
}
function historyView() {
  $("storage").textContent = stored
    ? "紀錄僅存在此瀏覽器，最多保留 100 筆。"
    : "瀏覽器儲存空間無法使用，紀錄只保留到本頁關閉。";
  $("historyCsv").disabled = !records.length;
  document.querySelector('[data-dialog="clear"]').disabled = !records.length;
  $("records").replaceChildren();
  if (!records.length)
    $("records").textContent =
      "尚無紀錄。在模擬實驗中執行事件，再按「儲存實驗」。";
  records.forEach(({ date, config: c, stats: s }) => {
    const row = document.createElement("div");
    row.className = "record between";
    const text = document.createElement("div"),
      desc = document.createElement("p"),
      button = document.createElement("button");
    text.textContent = `${new Date(date).toLocaleString("zh-TW")} · ${fmt(s.throughput)} Mbps`;
    desc.textContent = `${c.stations} 台 · CWmin ${c.cwMin} · 種子 ${c.seed} · ${num(s.events)} 次事件`;
    text.append(desc);
    button.textContent = "重現";
    button.onclick = () => {
      reset(c, s.events);
      view("lab");
      notify("已重現實驗");
    };
    row.append(text, button);
    $("records").append(row);
  });
}
try {
  const loaded = JSON.parse(localStorage.getItem(storageKey) || "[]");
  records = loaded
    .filter((r) => {
      try {
        config(r.config);
        return (
          typeof r.date === "string" &&
          Number.isInteger(r.stats.events) &&
          r.stats.events >= 0 &&
          r.stats.events <= 1e6 &&
          Number.isFinite(r.stats.throughput)
        );
      } catch {
        return false;
      }
    })
    .slice(0, 100);
} catch {
  stored = false;
}
$("save").onclick = () => {
  pause();
  if (sim.events > 1e6) return notify("超過 100 萬次事件，請改用 CSV 匯出");
  records.unshift({
    date: new Date().toISOString(),
    config: { ...sim.c },
    stats: sim.stats(),
  });
  records.length = Math.min(records.length, 100);
  persist();
  notify(stored ? "已儲存到實驗紀錄" : "已暫存，關閉頁面後會遺失");
};
$("confirm").onclick = () => {
  records = [];
  persist();
  $("clear").close();
  notify("已清除紀錄");
};
$("historyCsv").onclick = () =>
  download(
    "history",
    records.map((r) => ({ date: r.date, ...r.config, ...r.stats })),
  );
function listClients() {
  const list = $("clients");
  $("clientsCount").textContent = sim.stations.length;
  if (list.children.length !== sim.stations.length) {
    list.innerHTML = sim.stations
      .map(
        (st) =>
          `<button data-id="${st.id}">${icon(deviceType(st.id), 21)}STA ${pad(st.id)}<i></i></button>`,
      )
      .join("");
  }
  for (const btn of list.children)
    btn.className = sim.last.ids.includes(+btn.dataset.id) ? sim.last.kind : "";
}
function inspectStation(e) {
  const b = e.target.closest("[data-id]");
  if (!b) return;
  pause();
  const st = sim.stations[+b.dataset.id - 1];
  $("stationTitle").textContent = "STA " + pad(st.id);
  $("stationInfo").innerHTML = [
    ["退避計數", st.backoff],
    ["競爭視窗", st.cw],
    ["目前重試", st.retries],
    ["傳送嘗試", st.attempts],
    ["成功", st.success],
    ["碰撞", st.collisions],
    ["丟棄", st.drops],
  ]
    .map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`)
    .join("");
  $("client").showModal();
}
historyView();
restore();

$("clients").onclick = inspectStation;
network.onclick = inspectStation;
network.onkeydown = (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    inspectStation(e);
  }
};
