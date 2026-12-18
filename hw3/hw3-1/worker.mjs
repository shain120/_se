import { mix, radio, MissingTrack } from "./music.mjs";
const allowed = new Set([
  "https://se.4shain.dpdns.org",
  "https://shain120.github.io",
]);
const api = "/hw3/hw3-1/api/";
export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (![api + "mix", api + "radio"].includes(path))
      return new Response("Not found", { status: 404 });
    const origin = request.headers.get("Origin");
    const headers = { "Cache-Control": "no-store", Vary: "Origin" };
    const reply = (body, status = 200) =>
      Response.json(body, { status, headers });
    if (!allowed.has(origin))
      return reply({ error: "請從作品集開啟播放器。" }, 403);
    headers["Access-Control-Allow-Origin"] = origin;
    if (request.method === "OPTIONS")
      return new Response(null, {
        status: 204,
        headers: {
          ...headers,
          "Access-Control-Allow-Methods": "POST",
          "Access-Control-Allow-Headers": "Content-Type",
        },
      });
    if (request.method !== "POST")
      return reply({ error: "只接受 POST。" }, 405);
    const isMix = path === api + "mix";
    // Cloudflare sets cf.country at the edge. Do not trust client-supplied country headers.
    if (isMix && request.cf?.country !== "TW")
      return reply(
        { error: "AI 搜尋僅開放台灣 IP 使用。你仍可以播放歌曲和收聽電台。" },
        403,
      );
    if (
      !request.headers.get("Content-Type")?.startsWith("application/json") ||
      !(
        Number(request.headers.get("Content-Length")) > 0 &&
        Number(request.headers.get("Content-Length")) <= 4096
      )
    )
      return reply({ error: "請縮短搜尋內容。" }, 400);
    const input = await request.json().catch(() => null);
    const prompt = typeof input?.prompt === "string" ? input.prompt.trim() : "";
    const id = input?.id;
    const history = input?.history ?? "";
    if (
      typeof history !== "string" ||
      !/^(?:[0-9a-f]{8}){0,300}$/.test(history) ||
      ((!isMix || id !== undefined) &&
        (typeof id !== "string" || !/^[\w-]{11}$/.test(id))) ||
      (isMix && (!prompt || prompt.length > 180))
    )
      return reply({ error: "請輸入歌名、曲風或心情。" }, 400);
    try {
      const key = request.headers.get("CF-Connecting-IP") || "unknown";
      const limiter = isMix ? env.MIX_LIMIT : env.RADIO_LIMIT;
      if (
        !(await limiter.limit({ key })).success ||
        (isMix && !(await env.TOTAL_LIMIT.limit({ key: "all" })).success)
      ) {
        headers["Retry-After"] = "60";
        return reply({ error: "使用次數已達上限，請一分鐘後再試。" }, 429);
      }
      if (isMix) return reply(await mix(env.AI, prompt, id, history));
      const tracks = (await radio(id)).filter((x) => x.id !== id);
      if (tracks.length) return reply({ tracks });
    } catch (error) {
      if (error instanceof MissingTrack)
        return reply(
          {
            error:
              "YouTube Music 找不到這個版本。請確認連結，或貼上原曲網址。原歌單已保留。",
          },
          422,
        );
      // Never log search text, visitor data or provider responses.
    }
    return reply(
      {
        error: isMix
          ? "暫時無法建立 10 首歌單，請稍後再試。"
          : "暫時無法連上 YouTube Music 電台。",
      },
      502,
    );
  },
};
