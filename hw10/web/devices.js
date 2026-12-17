const deviceType = (id) =>
  ["laptop", "mobile", "monitor", "tablet"][(id - 1) % 4];

function nodeContent(st, small, sending, kind, total) {
  const compact = total > (small ? 10 : 12);
  const r = compact ? (total > 24 ? 3.5 : 13) : small ? 21 : 30;
  const size = small ? 22 : 31;
  const fill = sending
    ? kind === "collision"
      ? "#ee4d31"
      : "url(#signal)"
    : "var(--node)";
  const ink = sending ? "white" : "var(--ink)";
  const badge =
    kind === "idle"
      ? `<g transform="translate(${r * 0.82} ${-r * 0.8})"><rect x="-15" y="-10" width="30" height="20" rx="10" fill="var(--blue)"/><text data-end="${st.backoff}" y="4" font-size="11" fill="var(--paper)">${st.backoff}</text></g>`
      : "";
  const body = compact
    ? total > 24
      ? ""
      : `<text y="4" font-size="11" fill="${ink}">${st.id}</text>`
    : `<g transform="translate(${-size / 2} ${-size / 2})" color="${ink}">${icon(deviceType(st.id), size)}</g>
 <text y="${r + (small ? 16 : 21)}" font-size="${small ? 12 : 15}" stroke="var(--canvas)" stroke-width="4" paint-order="stroke" fill="${sending ? (kind === "collision" ? "var(--bad)" : "var(--blue)") : "var(--ink)"}">STA ${pad(st.id)}</text>${badge}`;
  return `<g class="nodeFace"><circle r="${r}" fill="${fill}" stroke="var(--rim)" stroke-width="1.3"/>${body}</g>`;
}
