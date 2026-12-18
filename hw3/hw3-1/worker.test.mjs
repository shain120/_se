import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.mjs";
import { parseMix, playCount } from "./music.mjs";
import {
  videoIdFromText,
  discovery,
  historyTokens,
  titleKey,
} from "./selection.js";
const origin = "https://se.4shain.dpdns.org";
const allow = { limit: async () => ({ success: true }) };
const defaults = { MIX_LIMIT: allow, TOTAL_LIMIT: allow, RADIO_LIMIT: allow };
const id = (n) => "song" + String(n).padStart(7, "0");
function request(route, body, country = "TW", from = origin) {
  const json = JSON.stringify(body);
  const req = new Request(origin + "/hw3/hw3-1/api/" + route, {
    method: "POST",
    headers: {
      Origin: from,
      "Content-Type": "application/json",
      "Content-Length": String(Buffer.byteLength(json)),
      "CF-IPCountry": "TW",
    },
    body: json,
  });
  req.cf = { country };
  return req;
}
const run = (req, env = {}) => worker.fetch(req, { ...defaults, ...env });
test("fail closed before calling AI, including spoofed headers and absent location", async () => {
  for (const country of ["US", "CN", "XX", "", null]) {
    let req = request("mix", { prompt: "Jpop" }, country);
    if (!country) delete req.cf;
    assert.equal((await run(req)).status, 403);
  }
  assert.equal(
    (await run(request("mix", { prompt: "rap" }, "TW", "https://example.org")))
      .status,
    403,
  );
});
test("invalid requests and rate limits do not trigger inference", async () => {
  assert.equal((await run(request("mix", { prompt: " " }))).status, 400);
  assert.equal((await run(request("radio", { id: "wrong" }))).status, 400);
  for (const key of ["MIX_LIMIT", "TOTAL_LIMIT"]) {
    const response = await run(request("mix", { prompt: "給我特別的" }), {
      [key]: { limit: async () => ({ success: false }) },
    });
    assert.equal(response.status, 429);
    assert.equal(response.headers.get("Retry-After"), "60");
  }
});
test("strip markdown, refuse free text, cap model output at ten", () => {
  assert.deepEqual(parseMix('```json\n["a","b","a",null]\n```'), ["a", "b"]);
  assert.throws(() => parseMix("hello"));
  assert.equal(
    parseMix(Array.from({ length: 30 }, (_, n) => String(n))).length,
    10,
  );
});
const runs = (text) => ({ runs: [{ text }] });
test("ten tracks including a pinned song, duplicates filled by radio, no additional inference", async (t) => {
  let calls = 0,
    searches = 0;
  const AI = {
    run: async () => {
      calls++;
      return {
        response: JSON.stringify(
          Array.from({ length: 15 }, (_, i) => "Song " + i),
        ),
      };
    },
  };
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.equal(new URL(url).hostname, "music.youtube.com");
    if (url.includes("/next"))
      return Response.json(
        Array.from({ length: 25 }, (_, n) => ({
          playlistPanelVideoRenderer: {
            videoId: id(n),
            title: runs("Track " + n),
            shortBylineText: runs("Artist"),
            lengthText: runs("2:01"),
          },
        })),
      );
    searches++;
    const flex = (text) => ({
      musicResponsiveListItemFlexColumnRenderer: { text: runs(text) },
    });
    return Response.json({
      musicResponsiveListItemRenderer: {
        playlistItemData: { videoId: id(searches % 6) },
        flexColumns: [
          flex(JSON.parse(opts.body).query),
          flex("Artist • Release • 3:31"),
        ],
      },
    });
  });
  const response = await run(
    request("mix", { prompt: "給我 rap jpop", id: id(0) }),
    { AI },
  );
  const { tracks, matched } = await response.json();
  assert.equal(tracks[0].id, id(0));
  assert.equal(new Set(tracks.map((x) => x.id)).size, 10);
  assert.equal(tracks.length, 10);
  assert.equal(matched, 6);
  assert.equal(searches, 9);
  const radio = await run(
    request("radio", { id: id(9) }, "US", "https://shain120.github.io"),
    { AI },
  );
  assert.equal(
    radio.headers.get("Access-Control-Allow-Origin"),
    "https://shain120.github.io",
  );
  assert.equal((await radio.json()).tracks.length, 24);
  assert.equal(calls, 1);
});

const video = "MKYVv_9HqE4",
  original = "STRANGER THAN HEAVEN",
  videoTitle = '"STRANGER THAN HEAVEN" Main Theme Lyric Video';
function row(videoId, title, artist, views = "30萬") {
  const flex = (text) => ({
    musicResponsiveListItemFlexColumnRenderer: { text: runs(text) },
  });
  return {
    musicResponsiveListItemRenderer: {
      playlistItemData: { videoId },
      flexColumns: [
        flex(title),
        flex(artist + " • Album • 3:51"),
        flex("播放次數：" + views),
      ],
    },
  };
}
function panel(videoId, title, artist) {
  return {
    playlistPanelVideoRenderer: {
      videoId,
      title: runs(title),
      shortBylineText: runs(artist),
      lengthText: runs("4:03"),
    },
  };
}
const modelTracks = Array.from(
  { length: 10 },
  (_, n) => "Artist " + n + " - Song " + n,
);
const AI = { run: async () => ({ response: modelTracks }) };
test("YouTube links pin only the requested video ID", () => {
  for (const url of [
    "https://www.youtube.com/watch?v=" +
      video +
      "\\&list=RD" +
      video +
      "\\&start_radio=1",
    "https://music.youtube.com/watch?list=test&v=" + video,
    "https://youtu.be/" + video + "?si=track",
    "以 https://m.youtube.com/watch?v=" + video + " 開始",
  ])
    assert.equal(videoIdFromText(url), video);
  for (const url of [
    "https://www.youtube.com.evil.test/watch?v=" + video,
    "https://invalid.test/watch?v=" + video,
    "https://youtube.com/playlist?list=" + video,
  ])
    assert.equal(videoIdFromText(url), null);
});
test("pin the main theme or the lyric video, rejecting unrelated first hits", async (t) => {
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    const { query, params } = JSON.parse(opts.body);
    if (url.includes("/next"))
      return Response.json([
        panel("otherSong00", "Wrong", "Wrong"),
        panel(video, videoTitle, "XBOX"),
      ]);
    if (query.includes(original))
      return Response.json(
        params.startsWith("EgWKAQIQ")
          ? [
              row(id(41), original + " cover", "Someone"),
              row(video, videoTitle, "XBOX"),
            ]
          : [
              row(id(42), "Higher Than Heaven", "Other"),
              row(id(43), original, "Karaoke Covers"),
              row(
                "rq1SZnr-q1o",
                original,
                "Snoop Dogg、Tori Kelly、Satoshi Fujihara 和 Ado",
              ),
            ],
      );
    const n = modelTracks.indexOf(query);
    return Response.json(row(id(n), "Song " + n, "Artist " + n));
  });
  for (const [input, first] of [
    [{ prompt: original }, "rq1SZnr-q1o"],
    [{ prompt: videoTitle }, video],
    [{ prompt: "用這首歌", id: video }, video],
  ]) {
    const res = await run(request("mix", input), { AI });
    const data = await res.json();
    assert.equal(data.tracks?.[0].id, first);
    assert.equal(data.tracks.length, 10);
    assert.equal(data.seedId, first);
  }
});
test("refresh keeps the requested recording and replaces the other nine", async (t) => {
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    if (url.includes("/next"))
      return Response.json([panel(video, videoTitle, "XBOX")]);
    const n = modelTracks.indexOf(JSON.parse(opts.body).query);
    return Response.json([
      row(id(n), "Song " + n, "Artist " + n),
      row(id(n + 10), "Another " + n, "Artist " + n),
    ]);
  });
  const body = { prompt: "從這首歌開始", id: video };
  const first = await (await run(request("mix", body), { AI })).json();
  const next = await (
    await run(
      request("mix", { ...body, history: historyTokens(first.tracks) }),
      { AI },
    )
  ).json();
  assert.equal(next.tracks[0].id, video);
  assert.equal(
    new Set([...first.tracks, ...next.tracks].map((t) => t.id)).size,
    19,
  );
});
test("never invent a substitute for an unavailable link or explicit title", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json([row(id(0), "Wrong", "Artist")]),
  );
  for (const input of [
    { prompt: "用這首歌", id: video },
    { prompt: "以〈Test〉開始" },
  ]) {
    const r = await run(request("mix", input));
    assert.equal(r.status, 422);
  }
});
test("discovery prefers deep cuts, no recent recording, no covers and no history in model input", async (t) => {
  assert.equal(playCount("播放次數：1.2億"), 120000000);
  assert.equal(playCount("播放次數：3.6萬"), 36000);
  assert.equal(playCount("播放次數："), null);
  assert.ok(discovery("給我特別的"));
  assert.ok(discovery("少人聽的 J-Pop"));
  assert.ok(!discovery("不要太冷門"));
  assert.equal(titleKey("My Song (Remastered 2026)"), titleKey("My Song"));
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    const n = modelTracks.indexOf(JSON.parse(opts.body).query),
      artist = "Artist " + n;
    return Response.json([
      row(id(n), "Song " + n, artist, "3億"),
      row(id(n + 10), "Song " + n + " (Cover)", artist),
      row(id(n + 20), "Album cut " + n, artist, "8萬"),
      row(id(n + 30), "Second cut " + n, artist, "50萬"),
    ]);
  });
  const first = await (
    await run(request("mix", { prompt: "給我特別的" }), { AI })
  ).json();
  assert.equal(first.tracks.length, 10);
  assert.equal(new Set(first.tracks.map((t) => t.artist)).size, 10);
  const history = historyTokens(first.tracks);
  let messages;
  const second = await (
    await run(request("mix", { prompt: "給我特別的", history }), {
      AI: {
        run: async (_, input) => {
          messages = input.messages;
          return AI.run();
        },
      },
    })
  ).json();
  assert.equal(second.tracks.length, 10);
  assert.ok(!JSON.stringify(messages).includes(history));
  assert.ok(
    [...first.tracks, ...second.tracks].every(
      (t) => t.plays < 1000000 && !t.title.includes("Cover"),
    ),
  );
  assert.equal(
    new Set([...first.tracks, ...second.tracks].map((t) => t.id)).size,
    20,
  );
  assert.equal(
    (await run(request("mix", { prompt: "給我特別的", history: "wrong" })))
      .status,
    400,
  );
});
