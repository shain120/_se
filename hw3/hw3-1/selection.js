// Shared by the browser and Worker so both compare the same recording.
export const normalize = (value) =>
  value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
export function titleKey(title) {
  return normalize(
    title
      .replace(
        /\s*(?:main theme\s+)?(?:official\s+)?(?:lyrics? video|music video|official audio|mv)$/i,
        "",
      )
      .replace(
        /[（(【[]\s*(?:feat\.?|ft\.?|合作演出|remaster|official|lyrics?|live|acoustic|instrumental|cover|翻唱|純音樂).*$/i,
        "",
      )
      .replace(
        /\s+[-–—]\s+(?:\d{4}\s+)?(?:remaster|live|acoustic|radio edit|instrumental|cover).*/i,
        "",
      ),
  );
}
export const artistKey = (artist) =>
  normalize(artist.split(/、|, | 和 | feat\.? /i)[0]);
export function discovery(prompt) {
  return /特別|特别|小眾|小众|冷門|冷门|新鮮|沒聽過|挖寶|不一樣|驚喜|少人聽|不要熱門|不要芭樂|寶藏|surprise|deep cuts?|hidden gems?|underrated|obscure/i.test(
    prompt.replace(/(?:不要|不想要|別給我)(?:太)?(?:冷門|小眾|特別)/g, ""),
  );
}
// Short comparison tokens keep names and listening history out of model input.
// They are for deduplication only, not cryptographic protection.
function token(key) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++)
    h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return (h >>> 0).toString(16).padStart(8, "0");
}
export function tokens(track) {
  return [
    token("id:" + track.id),
    token("title:" + titleKey(track.title)),
    token("by:" + artistKey(track.artist)),
  ];
}
export function historyTokens(tracks) {
  return [...new Set(tracks.slice(0, 100).flatMap(tokens))].join("");
}
export function videoIdFromText(input) {
  const link = input.match(/https?:\/\/[^\s<>"）)]+/i)?.[0];
  if (!link) return null;
  let url;
  try {
    url = new URL(link.replaceAll("\\&", "&").replaceAll("&amp;", "&"));
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www\.|m\.|music\.)/, "");
  let id;
  if (host === "youtu.be") id = url.pathname.split("/")[1];
  if (host === "youtube.com") {
    if (url.pathname === "/watch") id = url.searchParams.get("v");
    else id = url.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1];
  }
  return /^[\w-]{11}$/.test(id || "") ? id : null;
}
