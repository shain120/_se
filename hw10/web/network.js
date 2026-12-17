const $ = (id) => document.getElementById(id);
const icons = {
  trash: "M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7",
  laptop: "M4 16V6q0-1 1-1h14q1 0 1 1v10M2 18h20",
  mobile: "M8 2h8q2 0 2 2v16q0 2-2 2H8q-2 0-2-2V4q0-2 2-2M11 19h2",
  monitor: "M4 4h16q1 0 1 1v11q0 1-1 1H4q-1 0-1-1V5q0-1 1-1M12 17v3m-4 0h8",
  tablet: "M6 2h12q2 0 2 2v16q0 2-2 2H6q-2 0-2-2V4q0-2 2-2M10 19h4",
  wifi: "M2 8a16 16 0 0120 0M5.5 12a10.5 10.5 0 0113 0M9 16a5 5 0 016 0M12 20h.01",
  moon: "M20.7 14A9 9 0 0110 3.3 9 9 0 1020.7 14Z",
  sun: "M17 12a5 5 0 11-10 0 5 5 0 0110 0M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M5 19l1.4-1.4M17.6 6.4L19 5",
  help: "M22 12a10 10 0 11-20 0 10 10 0 0120 0M9 9a3 3 0 116 0c0 2-3 2-3 5M12 17h.01",
  bookmark: "M6 21V5q0-2 2-2h8q2 0 2 2v16l-6-4Z",
  settings:
    "M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 11-4 0 2 2 0 014 0M17 17a2 2 0 11-4 0 2 2 0 014 0",
  play: "M6 4L20 12 6 20Z",
  pause: "M7 5h3v14H7zM15 5h3v14h-3z",
  step: "M5 5l10 7-10 7ZM19 5v14",
  fast: "M2 5l9 7-9 7ZM13 5l9 7-9 7Z",
  reset: "M3 10a9 9 0 118 11 9 9 0 01-7-5M3 4v6h6",
  more: "M4 12h.1M12 12h.1M20 12h.1",
  download: "M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4",
  close: "M6 6l12 12M6 18 18 6",
  antenna:
    "M12 12h.01M8 8a6 6 0 000 8M16 8a6 6 0 010 8M5 5a10 10 0 000 14M19 5a10 10 0 010 14",
  chart: "M4 21v-8h3v8zM11 21V8h3v13zM18 21V3h3v18z",
  history: "M3 10a9 9 0 118 11 9 9 0 01-7-5M3 4v6h6M12 7v5l3 2",
  info: "M22 12a10 10 0 11-20 0 10 10 0 0120 0M12 11v6M12 7h.01",
};
function icon(name, size = 19) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" fill="${["play", "pause"].includes(name) ? "currentColor" : "none"}" stroke="currentColor" stroke-width="${name === "more" ? 3.6 : 2}" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`;
}
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon)));
const pad = (n) => String(n).padStart(2, "0");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const narrow = matchMedia("(max-width: 560px)");
const network = $("network");
const eventMs = 1200,
  flightMs = 720;
let motion = [];
let counters = [];
let countdownSlots = 0;
function showFrame(t) {
  for (const a of motion) a.currentTime = t;
  const left = reduced.matches
    ? 0
    : Math.max(0, Math.ceil(countdownSlots * (1 - t / flightMs)));
  for (const el of counters) {
    const value = String(+el.dataset.end + left);
    if (el.textContent !== value) el.textContent = value;
  }
}

function drawNetwork(sim, t) {
  const { kind, ids } = sim.last;
  const small = narrow.matches;
  const n = sim.stations.length;
  const w = small ? 380 : 900,
    h = small ? 400 : 480;
  const active = kind === "collision" ? "#ff5632" : "#0081ff";
  network.setAttribute("viewBox", `${-w / 2} ${-h / 2} ${w} ${h}`);
  let links = "",
    nodes = "",
    packets = "";
  for (const st of sim.stations) {
    const a = ((st.id - 1) * Math.PI * 2) / n - Math.PI / 2;
    const x = Math.cos(a) * (small ? 149 : 313),
      y = Math.sin(a) * (small ? 146 : 171);
    const sending = ids.includes(st.id);
    const label = "STA " + pad(st.id);
    if (sending) {
      const line = `x1="${x}" y1="${y}" x2="0" y2="0"`;
      links += `<g stroke="${active}"><line ${line} stroke-width="10" opacity=".12" filter="url(#glow)"/><line ${line} stroke-width="2.7"/><line ${line} stroke="white" opacity=".6" stroke-width="1"/></g>`;
      if (!reduced.matches)
        packets += `<g class="packet" pointer-events="none" data-id="${st.id}" data-x="${x}" data-y="${y}"><circle r="12" fill="${active}" opacity=".22"/><circle r="6.5" fill="white" stroke="${active}" stroke-width="3"/></g>`;
    }
    nodes += `<g class="station" role="button" tabindex="0" data-id="${st.id}" aria-label="查看 ${label}" transform="translate(${x} ${y})"><title>${label} · 退避 ${st.backoff} · CW ${st.cw}</title>${nodeContent(st, small, sending, kind, n)}</g>`;
  }
  const size = small ? 40 : 57;
  network.innerHTML = `<defs><linearGradient id="signal" x2=".12" y2="1"><stop stop-color="#52bdff"/><stop offset=".56" stop-color="#007aff"/><stop offset="1" stop-color="#005ce5"/></linearGradient><filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4"/></filter></defs>
 <g transform="scale(${small ? 0.75 : 1})">
 ${[78, 111, 151, 202, 267, 348, 447].map((r, i) => `<circle r="${r}" fill="#3497ff" fill-opacity="${0.042 - i * 0.006}" stroke="var(--ray)" stroke-opacity="${0.46 - i * 0.061}"/>`).join("")}</g>
 ${links} ${nodes}
 <g class="hub"><circle r="${size + 6}" fill="var(--node)" stroke="var(--rim)"/><circle r="${size}" fill="url(#signal)"/>
 <g color="white" transform="translate(${-size * 0.57} ${-size * 0.57})">${icon("wifi", size * 1.14)}</g></g>
 <circle class="pulse" r="${size + 8}" fill="none" stroke="${active}" stroke-width="2" opacity="0"/>
 ${packets}`;
  countdownSlots = sim.last.slots;
  counters = network.querySelectorAll("[data-end]");
  motion = [];
  if (!reduced.matches && ids.length) {
    for (const p of network.querySelectorAll(".packet")) {
      const { x, y } = p.dataset;
      const a = p.animate(
        [
          { transform: `translate(${x}px, ${y}px)`, opacity: 1 },
          { opacity: 1, offset: 0.9 },
          { transform: "translate(0px, 0px)", opacity: 0 },
        ],
        { duration: flightMs, fill: "both" },
      );
      a.pause();
      motion.push(a);
    }
    const ring = network.querySelector(".pulse").animate(
      [
        { transform: "scale(1)", opacity: 0.95 },
        { transform: "scale(2.1)", opacity: 0 },
      ],
      { delay: flightMs, duration: 360, easing: "ease-out", fill: "forwards" },
    );
    ring.pause();
    motion.push(ring);
  }
  showFrame(t);
}
