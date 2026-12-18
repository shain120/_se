import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.mjs";
import { parseMix } from "./music.mjs";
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
        flexColumns: [flex("Song"), flex("Artist • Release • 3:31")],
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
