import { starter } from "./starter.js";
import {
  discovery,
  historyTokens,
  normalize,
  videoIdFromText,
} from "./selection.js";

const $ = (id) => document.getElementById(id);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const service = "https://se.4shain.dpdns.org/hw3/hw3-1/api/";
const valid = (track) =>
  /^[\w-]{11}$/.test(track?.id || "") &&
  typeof track.title === "string" &&
  typeof track.artist === "string" &&
  /^https:\/\/(yt3\.googleusercontent\.com|lh3\.googleusercontent\.com|i\.ytimg\.com|yt3\.ggpht\.com)\//.test(
    track.cover,
  );
const musicURL = (id) => "https://music.youtube.com/watch?v=" + id;
const picture = (track, size) =>
  track.cover.replace(/=w\d+-h\d+/, "=w" + size + "-h" + size);
function load() {
  try {
    return JSON.parse(localStorage.getItem("sonora-v1")) || {};
  } catch {
    return {};
  }
}
const memory = load();
let recents = (memory.recents || []).filter(valid),
  mixes = (memory.mixes || []).filter((x) => x.tracks?.every(valid));
let queue =
  Array.isArray(memory.queue) &&
  memory.queue.length &&
  memory.queue.every(valid)
    ? memory.queue
    : starter.slice();
let position =
  Number.isInteger(memory.position) && queue[memory.position]
    ? memory.position
    : 0;
let label = memory.label || "今日選曲",
  saved = Array.isArray(memory.saved) ? memory.saved.filter(valid) : [];
let auto = memory.auto !== false,
  repeat = auto ? "off" : memory.repeat || "off",
  inSaved = false;
let bufferTimer,
  failedTracks = 0;
let revision = 0,
  loadingRadio = false,
  toastTimer;
let player,
  ready = false,
  playing = false,
  dragging = false,
  volume = memory.volume ?? 75,
  previous = volume || 75;
const current = () => queue[position];
function persist() {
  try {
    localStorage.setItem(
      "sonora-v1",
      JSON.stringify({
        recents,
        mixes,
        queue,
        position,
        label,
        saved,
        auto,
        repeat,
        volume,
      }),
    );
  } catch {
    notify("瀏覽器無法儲存目前的歌單。");
  }
}
function notify(message, ms = 3600) {
  clearTimeout(toastTimer);
  $("notice").textContent = message;
  $("notice").hidden = false;
  if (ms) toastTimer = setTimeout(() => ($("notice").hidden = true), ms);
}
function control(id, icon, title) {
  const button = $(id);
  button.querySelector("use").setAttribute("href", "#" + icon);
  button.setAttribute("aria-label", title);
  button.title = title;
}
function drawRange(el) {
  el.style.setProperty("--value", (100 * el.value) / el.max + "%");
}
function clock(seconds) {
  const n = Math.max(0, Math.floor(seconds || 0));
  return Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
}
function coverImage(img, track, size) {
  img.onerror = () => {
    img.onerror = null;
    img.src = "https://i.ytimg.com/vi/" + track.id + "/hqdefault.jpg";
  };
  img.src = picture(track, size);
}
function drawFavorite() {
  const liked = saved.some((s) => s.id === current().id);
  $("love").setAttribute("aria-pressed", liked);
  $("miniLove").setAttribute("aria-pressed", liked);
  control("miniLove", "star", liked ? "從收藏移除" : "加入收藏");
  control("love", "star", liked ? "從收藏移除" : "加入收藏");
}
function drawList(reveal = false) {
  $("queueBtn").setAttribute("aria-pressed", !inSaved);
  $("savedBtn").setAttribute("aria-pressed", inSaved);
  const list = inSaved ? saved : queue;
  $("mixName").textContent = inSaved ? "我的收藏" : label;
  $("mixName").title = $("mixName").textContent;
  $("count").textContent = list.length + " 首";
  const fragment = document.createDocumentFragment();
  let active;
  for (const track of list) {
    const row = $("row").content.firstElementChild.cloneNode(true);
    coverImage(row.querySelector("img"), track, 120);
    row.querySelector("b").textContent = track.title;
    row.querySelector("small").textContent = track.artist;
    row.querySelector("time").textContent = track.duration;
    row.title = track.title + " · " + track.artist;
    if (track.id === current().id) {
      row.setAttribute("aria-current", "true");
      active = row;
    }
    row.onclick = () => {
      let index = queue.findIndex((s) => s.id === track.id);
      if (index === -1) {
        index = position + 1;
        queue.splice(index, 0, track);
      }
      if (index === position) toggle();
      else choose(index, true);
    };
    fragment.append(row);
  }
  if (!list.length) {
    const help = document.createElement("p");
    help.className = "empty";
    help.textContent = "點一下歌名旁的愛心，把喜歡的歌留在這裡。";
    fragment.append(help);
  }
  const panel = $("tracks");
  panel.replaceChildren(fragment);
  if (reveal && active) {
    const delta =
      active.getBoundingClientRect().top - panel.getBoundingClientRect().top;
    if (delta < 0 || delta + active.offsetHeight > panel.clientHeight)
      panel.scrollTo({
        top: panel.scrollTop + delta - panel.clientHeight * 0.36,
        behavior: reduced.matches ? "instant" : "smooth",
      });
  }
}
function showSong() {
  const song = current();
  $("miniTitle").textContent = song.title;
  $("miniArtist").textContent = song.artist;
  $("originText").textContent = label;
  coverImage($("miniCover"), song, 120);
  $("miniSeek").value = 0;
  $("miniSeek").disabled = true;
  drawRange($("miniSeek"));
  if (view === "queue" || view === "mix") renderFeed();
  else markActive();
  document.title = song.title + " · Sonora";
  $("title").textContent = song.title;
  $("title").title = song.title;
  $("artist").textContent = song.artist;
  $("fromSong").querySelector("span").textContent =
    "從〈" + song.title + "〉延伸歌單";
  $("source").href = musicURL(song.id);
  $("problem").hidden = true;
  coverImage($("album"), song, 640);
  $("mist").style.backgroundImage =
    "url(" + JSON.stringify(picture(song, 320)) + ")";
  if (!reduced.matches)
    $("mist").animate([{ opacity: 0.32 }, { opacity: 0.74 }], {
      duration: 800,
    });
  $("time").textContent = "0:00";
  $("length").textContent = song.duration;
  $("seek").value = 0;
  $("seek").disabled = true;
  drawRange($("seek"));
  drawFavorite();
  drawList(true);
}
function warn(message, radioId) {
  const link = document.createElement("a");
  const id = radioId || current().id;
  link.href = musicURL(id) + (radioId ? "&list=RDAMVM" + id : "");
  link.textContent = radioId ? "開啟原生電台 ↗" : "在 YouTube Music 播放 ↗";
  link.target = "_blank";
  link.rel = "noopener";
  $("problem").replaceChildren(message + " ", link);
  $("problem").hidden = false;
}
function setPlaying(value) {
  playing = value;
  document.body.classList.toggle("playing", value);
  control("miniPlay", value ? "pause" : "start", value ? "暫停" : "播放");
  control("play", value ? "pause" : "start", value ? "暫停" : "播放");
}
function choose(index, start) {
  if (!queue[index]) return;
  clearTimeout(bufferTimer);
  dragging = false;
  position = index;
  revision++;
  setPlaying(false);
  showSong();
  persist();
  if (ready) {
    if (start) player.loadVideoById(current().id);
    else player.cueVideoById(current().id);
  } else if (start) openPlayer();
}
function openPlayer() {
  if (player) return;
  if (!window.YT?.Player) {
    notify("播放器尚未載入，請稍候再試。");
    if (!$("yt-api")) loadPlayerAPI();
    return;
  }
  $("cover").hidden = true;
  document.body.classList.add("videoOpen");
  $("video").hidden = false;
  player = new YT.Player("player", {
    width: "100%",
    height: "100%",
    videoId: current().id,
    playerVars: {
      origin: location.origin,
      playsinline: 1,
      autoplay: 1,
      controls: 1,
    },
    events: {
      onReady() {
        ready = true;
        setVolume(volume);
        if (player.getVideoData()?.video_id !== current().id)
          player.loadVideoById(current().id);
        else player.playVideo();
      },
      onAutoplayBlocked() {
        notify("請在播放器中按下播放。");
      },
      onStateChange(event) {
        const state = event.data;
        clearTimeout(bufferTimer);
        if (state === 3) {
          bufferTimer = setTimeout(() => {
            warn("載入時間較長，可按下一首或改到原站播放。");
          }, 12000);
        }
        setPlaying(state === 1);
        if (state === 1) {
          failedTracks = 0;
          if (recents[0]?.id !== current().id) {
            recents = [
              current(),
              ...recents.filter((t) => t.id !== current().id),
            ].slice(0, 30);
            persist();
            if (view === "recent") renderFeed();
          }
          $("problem").hidden = true;
          updateTime();
        }
        if (state === 0) advance(true);
      },
      onError(event) {
        clearTimeout(bufferTimer);
        setPlaying(false);
        if (
          position === 0 &&
          mixes.some((m) => m.name === label && m.seedId === current().id)
        ) {
          warn("指定版本無法嵌入，請前往原站收聽或按下一首。");
          return;
        }
        if (
          auto &&
          [100, 101, 150].includes(event.data) &&
          ++failedTracks < 3
        ) {
          const version = revision;
          warn("這首歌不開放嵌入，將接續下一首。");
          setTimeout(() => {
            if (version === revision && !playing && auto) advance(true);
          }, 4000);
        } else warn("這首歌無法嵌入播放。");
      },
    },
  });
}
function loadPlayerAPI() {
  const script = document.createElement("script");
  script.src = "https://www.youtube.com/iframe_api";
  script.id = "yt-api";
  script.onerror = () => {
    script.remove();
    warn("無法載入播放器。");
  };
  document.head.append(script);
}
function toggle() {
  if (!ready) return openPlayer();
  if (playing) player.pauseVideo();
  else player.playVideo();
}
function updateTime() {
  if (!ready || dragging || player.getVideoData()?.video_id !== current().id)
    return;
  const length = player.getDuration();
  if (!length) return;
  const seek = $("seek");
  seek.disabled = false;
  $("miniSeek").max = length;
  $("miniSeek").disabled = false;
  $("miniSeek").value = player.getCurrentTime();
  drawRange($("miniSeek"));
  seek.max = length;
  seek.value = player.getCurrentTime();
  drawRange(seek);
  $("time").textContent = clock(seek.value);
  $("length").textContent = clock(length);
  if (playing && !player.isMuted() && player.getVolume() !== volume)
    displayVolume(player.getVolume());
}
function displayVolume(value) {
  volume = Number(value);
  if (volume) previous = volume;
  $("volume").value = volume;
  drawRange($("volume"));
  control("mute", volume ? "loud" : "quiet", volume ? "靜音" : "取消靜音");
}
function setVolume(value) {
  displayVolume(value);
  if (ready) {
    player.setVolume(volume);
    if (volume) player.unMute();
    else player.mute();
  }
}
$("volume").oninput = (e) => setVolume(e.target.value);
$("volume").onchange = persist;
$("mute").onclick = () => {
  setVolume(volume ? 0 : previous);
  persist();
};
$("seek").oninput = (e) => {
  dragging = true;
  drawRange(e.target);
  $("time").textContent = clock(e.target.value);
};
$("seek").onchange = (e) => {
  dragging = false;
  if (ready) player.seekTo(Number(e.target.value), true);
};
$("seek").onpointercancel = () => (dragging = false);
$("play").onclick = $("cover").onclick = toggle;
$("prev").onclick = () => {
  if (ready && player.getCurrentTime() > 4) player.seekTo(0, true);
  else choose(position > 0 ? position - 1 : queue.length - 1, true);
};
$("skip").onclick = () => advance(false);
$("shuffleBtn").onclick = () => {
  const others = queue.filter((t) => t.id !== current().id);
  for (let i = others.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [others[i], others[j]] = [others[j], others[i]];
  }
  queue = [current(), ...others];
  position = 0;
  revision++;
  drawList(true);
  if (view === "queue" || view === "mix") renderFeed();
  persist();
  notify("已重新排列接下來的歌曲");
};
function showModes() {
  $("auto").setAttribute("aria-checked", auto);
  $("radioNote").textContent = auto
    ? "YouTube Music 電台"
    : repeat === "all"
      ? "循環目前清單"
      : repeat === "one"
        ? "單曲循環"
        : "播放至清單結尾";
  $("cycle").dataset.mode = repeat;
  $("repeatBtn").dataset.mode = repeat;
  control(
    "repeatBtn",
    "repeat",
    { off: "循環已關閉", all: "清單循環", one: "單曲循環" }[repeat] +
      "，按一下切換",
  );
}
$("auto").onclick = () => {
  auto = !auto;
  repeat = "off";
  revision++;
  showModes();
  persist();
  notify(auto ? "清單播完後，由 YouTube Music 接續推薦" : "已關閉自動接續");
};
$("repeatBtn").onclick = () => {
  repeat = { off: "all", all: "one", one: "off" }[repeat];
  auto = false;
  revision++;
  showModes();
  persist();
  notify($("radioNote").textContent);
};
$("love").onclick = () => {
  const song = current();
  if (saved.some((x) => x.id === song.id))
    saved = saved.filter((x) => x.id !== song.id);
  else saved.unshift(song);
  drawFavorite();
  if (inSaved) drawList();
  if (view === "favorites" || view === "library") renderFeed();
  persist();
};
function showTab(favorites) {
  inSaved = favorites;
  $("tracks").scrollTop = 0;
  drawList(!favorites);
}
$("queueBtn").onclick = () => showTab(false);
$("savedBtn").onclick = () => showTab(true);

async function request(method, data) {
  const response = await fetch(service + method, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(35000),
  });
  const result = await response.json();
  if (
    !response.ok ||
    !Array.isArray(result.tracks) ||
    !result.tracks.every(valid)
  )
    throw new Error(result.error || "無法取得歌曲。");
  return result;
}
async function advance(ended) {
  if (ended && repeat === "one") return choose(position, true);
  if (position + 1 < queue.length) return choose(position + 1, true);
  if (!auto) {
    if (repeat === "all" || !ended) choose(0, true);
    return;
  }
  if (loadingRadio) return;
  loadingRadio = true;
  const seed = current().id,
    version = revision;
  $("radioNote").textContent = "正在取得電台推薦…";
  try {
    const { tracks } = await request("radio", { id: seed });
    if (version !== revision) return;
    const recent = new Set(queue.slice(-60).map((song) => song.id));
    const more = tracks.filter((track) => !recent.has(track.id));
    const next = more.length
      ? more
      : tracks.filter((track) => track.id !== seed);
    if (!next.length) throw new Error();
    queue = queue.slice(-60).concat(next);
    choose(queue.length - next.length, true);
  } catch {
    if (version === revision) warn("電台連線失敗，按下一首可重試。", seed);
  } finally {
    loadingRadio = false;
    showModes();
  }
}
function ideas(visible) {
  $("mobileNav").style.setProperty(
    "--tab",
    visible ? "3" : String({ home: 0, radio: 1, mix: 3 }[view] ?? 2),
  );
  $("ideas").hidden = !visible;
  $("prompt").setAttribute("aria-expanded", visible);
}
$("prompt").onfocus = () => ideas(!$("send").disabled);
$("prompt").onclick = () => ideas(!$("send").disabled);
$("prompt").oninput = () => ideas(!$("prompt").value);
document.addEventListener("pointerdown", (e) => {
  if (!$("search").contains(e.target)) ideas(false);
});
$("search").onfocusout = (e) => {
  if (!$("search").contains(e.relatedTarget)) ideas(false);
};
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (document.body.classList.contains("expanded")) expand(false);
    ideas(false);
    $("prompt").blur();
  }
  if (e.code === "Space" && e.target === document.body) {
    e.preventDefault();
    if (!e.repeat) toggle();
  }
  if (
    e.key === "/" &&
    e.target !== $("prompt") &&
    !document.body.classList.contains("expanded")
  ) {
    e.preventDefault();
    $("prompt").focus();
  }
});
async function generate(prompt, id) {
  if ($("send").disabled) return;
  prompt = prompt.trim();
  const original = prompt;
  if (!prompt) {
    $("prompt").focus();
    ideas(true);
    return;
  }
  if (/https?:\/\//i.test(prompt)) {
    id = videoIdFromText(prompt);
    if (!id) return notify("請貼上 YouTube 或 YouTube Music 的單曲連結。");
    // Strip share parameters, playlist IDs and tracking data from model input.
    prompt =
      prompt.replace(/https?:\/\/\S+/gi, "").trim() || "從這首歌延伸相似曲風";
  }
  if (prompt.length > 180) return notify("請將搜尋文字縮短至 180 字以內。");
  const explore = discovery(prompt);
  const previous = mixes.filter((m) =>
    id ? m.seedId === id : normalize(m.prompt || m.name) === normalize(prompt),
  );
  const avoid = explore
    ? [...mixes.flatMap((m) => m.tracks), ...recents, ...starter]
    : previous.flatMap((m) => m.tracks);
  const history = avoid.length ? historyTokens(avoid) : undefined;
  ideas(false);
  $("prompt").blur();
  $("prompt").value = original;
  $("prompt").readOnly = true;
  $("send").disabled = true;
  $("search").classList.add("busy");
  notify(
    explore
      ? "正在挑選較少人聽的歌…"
      : id
        ? "正在確認指定版本並挑選另外 9 首…"
        : "AI 正在選 10 首歌…",
    0,
  );
  try {
    const { tracks, matched, seedId } = await request("mix", {
      prompt,
      id,
      history,
    });
    if (tracks.length !== 10) throw new Error("未能取得完整歌單。");
    queue = tracks;
    label = seedId
      ? "從〈" + tracks[0].title + "〉延伸"
      : explore
        ? prompt + " · " + tracks[0].artist
        : prompt;
    inSaved = false;
    auto = true;
    repeat = "off";
    showModes();
    $("tracks").scrollTop = 0;
    mixes = [
      { name: label, tracks: queue.slice(), prompt, seedId },
      ...mixes.filter((m) => explore || m.name !== label),
    ].slice(0, 6);
    drawPlaylists();
    choose(0, playing);
    navigate("mix");
    $("prompt").value = "";
    notify(
      matched === 10
        ? "10 首已就緒，接著由 YouTube Music 續播"
        : "已建立 10 首歌單，電台補入 " + (10 - matched) + " 首",
    );
  } catch (err) {
    notify(
      err.name === "TimeoutError" || err instanceof TypeError
        ? "目前連線不穩，請稍後再試。"
        : err.message,
      5500,
    );
  } finally {
    $("prompt").readOnly = false;
    $("send").disabled = false;
    $("search").classList.remove("busy");
  }
}
$("search").onsubmit = (e) => {
  e.preventDefault();
  generate($("prompt").value);
};
for (const button of document.querySelectorAll("[data-query]"))
  button.onclick = () => generate(button.dataset.query);
$("fromSong").onclick = () => generate("從這首歌延伸相似曲風", current().id);

let view = "home",
  recommendations = [],
  stationTracks = [],
  stationSeed = "";
const names = {
  home: "首頁",
  favorites: "我的收藏",
  library: "資料庫",
  recent: "最近播放",
  radio: "電台",
  starter: "今日選曲",
  queue: "待播清單",
  mix: "播放列表",
};
function node(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}
function iconButton(name, title, action) {
  const button = node("button");
  button.innerHTML = `<svg><use href="#${name}"/></svg>`;
  button.setAttribute("aria-label", title);
  button.title = title;
  button.onclick = action;
  return button;
}
function playList(list, index, title) {
  if (!list.length) return;
  if (list !== queue) {
    queue = list.slice();
    label = title;
    auto = true;
    repeat = "off";
    showModes();
  }
  choose(index, true);
}
function shelf(title, list, style, feed = $("feed")) {
  const section = node("section", "shelf");
  const heading = node("div", "shelfTitle");
  const rail = node("div", style === "wide" ? "wide" : "rail " + style);
  heading.append(node("h2", null, title));
  section.append(heading, rail);
  feed.append(section);
  if (!list.length) {
    rail.append(
      node(
        "p",
        "empty",
        view === "favorites"
          ? "按下播放條上的星號，收藏喜歡的歌。"
          : "播放過的歌曲會出現在這裡。",
      ),
    );
    return;
  }
  if (style === "wide") {
    const bar = node("div", "mixBar");
    const start = iconButton("start", "從第一首播放", () =>
      playList(list, 0, title),
    );
    start.append("播放");
    const active =
      view === "mix" &&
      mixes.find((m) => m.name === label && m.tracks[0]?.id === queue[0]?.id);
    if (active?.prompt) {
      const refresh = iconButton(
        "shuffle",
        active.seedId ? "保留第一首，換掉其他 9 首" : "換一批，避開近期歌曲",
        () => generate(active.prompt, active.seedId),
      );
      refresh.className = "refresh";
      refresh.append("換一批");
      bar.append(refresh);
    }
    bar.append(start);
    heading.append(bar);
  } else {
    const arrows = node("div", "arrows");
    const slide = (dir) =>
      rail.scrollBy({
        left: dir * rail.clientWidth * 0.9,
        behavior: reduced.matches ? "instant" : "smooth",
      });
    const left = iconButton("chevron", "向左瀏覽" + title, () => slide(-1));
    const right = iconButton("chevron", "向右瀏覽" + title, () => slide(1));
    arrows.append(left, right);
    heading.append(arrows);
    const update = () => {
      left.disabled = rail.scrollLeft < 1;
      right.disabled =
        rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 1;
    };
    rail.onscroll = update;
    requestAnimationFrame(update);
  }
  list.forEach((song, index) => {
    const square = style === "picks" || style === "albums";
    const item = square
      ? node("button", style === "picks" ? "pick" : "albumCard")
      : $("row").content.firstElementChild.cloneNode(true);
    if (square) {
      const img = node("img");
      img.alt = "";
      const details = node("span", "name");
      details.append(node("b"), node("small"));
      item.append(img, details);
      if (style === "picks") {
        item.style.setProperty(
          "--image",
          "url(" + JSON.stringify(picture(song, 480)) + ")",
        );
        const badge = node("span", "playBadge");
        badge.innerHTML = '<svg><use href="#start"/></svg>';
        item.append(badge);
      }
    } else item.querySelector("time").textContent = song.duration;
    const img = item.querySelector("img");
    img.loading = "lazy";
    coverImage(img, song, square ? 480 : 120);
    item.dataset.song = song.id;
    item.title = song.title + " · " + song.artist;
    if (Number.isFinite(song.plays))
      item.title += " · 約 " + song.plays.toLocaleString("zh-TW") + " 次播放";
    item.querySelector("b").textContent = song.title;
    item.querySelector("small").textContent = song.artist;
    item.onclick = () => playList(list, index, title);
    rail.append(item);
  });
}
function markActive() {
  document
    .querySelectorAll("[data-song]")
    .forEach((row) =>
      row.setAttribute(
        "aria-current",
        String(row.dataset.song === current().id),
      ),
    );
}
function renderFeed() {
  $("heading").textContent = names[view];
  $("mobileNav").style.setProperty(
    "--tab",
    String({ home: 0, radio: 1, mix: 3 }[view] ?? 2),
  );
  document.querySelectorAll("[data-view]").forEach((el) => {
    if (el.dataset.view === view) el.setAttribute("aria-current", "page");
    else el.removeAttribute("aria-current");
  });
  $("feed").replaceChildren();
  switch (view) {
    case "home": {
      const picks = [0, 1, 3, 6, 8, 2, 7, 4, 5, 9].map(
        (index) => starter[index],
      );
      shelf("精選推薦", picks, "picks");
      if (recents.length) shelf("最近播放", recents, "albums");
      shelf(
        "快速選歌",
        recommendations.length ? recommendations : starter,
        "quick",
      );
      shelf(label, queue.slice(0, 16), "albums");
      break;
    }
    case "radio":
      if (stationTracks.length)
        shelf(stationSeed + " 電台", stationTracks, "wide");
      else $("feed").append(node("p", "empty", "正在連接 YouTube Music 電台…"));
      break;
    case "recent":
      shelf("近期收聽", recents, "wide");
      break;
    case "library": {
      const section = node("section", "shelf");
      const heading = node("div", "shelfTitle");
      heading.append(node("h2", null, "播放列表"));
      section.append(heading);
      for (const btn of $("playlists").children) {
        const copy = btn.cloneNode(true);
        copy.onclick = btn.onclick;
        section.append(copy);
      }
      const starterLink = iconButton("albumIcon", "今日選曲", () =>
        navigate("starter"),
      );
      starterLink.append("今日選曲");
      section.append(starterLink);
      section.classList.add("collection");
      $("feed").append(section);
      if (recents.length) shelf("最近播放", recents, "albums");
      shelf("我的收藏", saved, "wide");
      break;
    }
    case "favorites":
      shelf("收藏的歌曲", saved, "wide");
      break;
    case "starter":
      shelf("今日選曲", starter, "wide");
      break;
    default:
      shelf(label, queue, "wide");
  }
  markActive();
}
function drawPlaylists() {
  $("playlists").replaceChildren();
  for (const mix of mixes) {
    const button = iconButton("list", mix.name, () => {
      label = mix.name;
      queue = mix.tracks.slice();
      auto = true;
      repeat = "off";
      showModes();
      choose(0, playing);
      navigate("mix");
    });
    button.append(node("span", null, mix.name));
    $("playlists").append(button);
  }
}
async function navigate(target) {
  if (target === "search") {
    $("mobileNav").style.setProperty("--tab", "3");
    $("prompt").focus();
    ideas(true);
    return;
  }
  view = target;
  window.scrollTo(0, 0);
  if (view === "radio") {
    const seed = current();
    stationSeed = seed.artist;
    stationTracks = [];
    renderFeed();
    try {
      const result = await request("radio", { id: seed.id });
      if (stationSeed !== seed.artist || view !== "radio") return;
      stationTracks = result.tracks;
    } catch {
      if (view === "radio")
        $("feed").replaceChildren(
          node("p", "empty", "電台暫時無法連線，請再按一次電台重試。"),
        );
      return;
    }
  }
  renderFeed();
}
function expand(show, queueFirst = false) {
  document.body.classList.toggle("expanded", show);
  if (show) {
    $("now").scrollTop = 0;
    showTab(false);
    $("collapse").focus({ preventScroll: true });
    if (queueFirst)
      document.querySelector(".library").scrollIntoView({
        block: "nearest",
        behavior: reduced.matches ? "instant" : "smooth",
      });
    if (!reduced.matches)
      $("now").animate(
        [
          { opacity: 0.25, transform: "translateY(28px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 330, easing: "ease-out" },
      );
  } else {
    $("expand").focus({ preventScroll: true });
    renderFeed();
  }
}
for (const button of document.querySelectorAll("[data-view]"))
  button.onclick = () => navigate(button.dataset.view);
for (const [small, large] of Object.entries({
  miniPlay: "play",
  forward: "skip",
  back: "prev",
  miniLove: "love",
  random: "shuffleBtn",
  cycle: "repeatBtn",
}))
  $(small).onclick = () => $(large).click();
$("expand").onclick = () => expand(true);
$("upNext").onclick = () => expand(true, true);
$("collapse").onclick = () => expand(false);
$("similar").onclick = () => {
  expand(false);
  generate("從這首歌延伸相似曲風", current().id);
};
$("miniSeek").oninput = (e) => {
  dragging = true;
  drawRange(e.target);
};
$("miniSeek").onchange = $("seek").onchange;
$("miniSeek").onpointercancel = $("seek").onpointercancel;
window.addEventListener(
  "scroll",
  () => document.body.classList.toggle("scrolled", scrollY > 8),
  { passive: true },
);
window.addEventListener("resize", () =>
  document.querySelectorAll(".rail").forEach((el) => el.onscroll?.()),
);
drawPlaylists();
renderFeed();
request("radio", { id: starter[8].id })
  .then(({ tracks }) => {
    recommendations = tracks.slice(0, 24);
    if (view === "home" && !window.scrollY) renderFeed();
  })
  .catch(() => {
    /* The starter picks are available offline. */
  });

showModes();
displayVolume(volume);
showSong();
loadPlayerAPI();
setInterval(updateTime, 500);
