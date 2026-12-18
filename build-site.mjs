// Publish just the browser assets. Server code and local projects stay out.
import { cpSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const out = "dist/site";
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
function copy(from, to = from) {
  cpSync(from, out + "/" + to, { recursive: true });
}
copy("index.html");
copy("portfolio");
for (const name of ["index.html", "app.js", "style.css", "starter.js", "selection.js"])
  copy("hw3/hw3-1/" + name);
for (const n of [1, 2, 3, 6, 10])
  copy("hw" + n + "/docs/index.html", "hw" + n + "/index.html");
for (const name of ["app.js", "style.css", "runtime.js", "model.js"])
  copy("hw6/docs/" + name, "hw6/" + name);
for (const n of [4, 7, 8, 12, 13]) copy("hw" + n + "/index.html");
copy("hw8/dns.png");
for (const path of [
  "hw7/pages.js",
  "hw7/public/app.js",
  "hw7/public/style.css",
])
  copy(path);
for (const file of readdirSync("hw12"))
  if (/^diagram-\d+\.svg$/.test(file)) copy("hw12/" + file);
