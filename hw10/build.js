import { readFile, writeFile, mkdir } from "node:fs/promises";
const read = (path) => readFile(new URL(path, import.meta.url), "utf8");
const [html, style, model, devices, network, app] = await Promise.all(
  [
    "web/index.html",
    "web/style.css",
    "index.js",
    "web/devices.js",
    "web/network.js",
    "web/app.js",
  ].map(read),
);
const result = html
  .replace("/* STYLE */", () => style)
  .replace("/* APP */", () => [model, devices, network, app].join("\n"));
await mkdir(new URL("./docs/", import.meta.url), { recursive: true });
await writeFile(new URL("./docs/index.html", import.meta.url), result);
// Bundle the offline UI for JSR without requiring file-system permissions.
await writeFile(new URL("./docs/page.ts", import.meta.url),
  "export const page: string = " + JSON.stringify(result) + ";\n");
