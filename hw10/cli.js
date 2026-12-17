#!/usr/bin/env node
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { Simulator } from "./index.js";

try {
  const { values } = parseArgs({
    options: {
      port: { type: "string" },
      events: { type: "string" },
      stations: { type: "string" },
      seed: { type: "string" },
      help: { type: "boolean", short: "h" },
    },
  });
  function integer(flag, fallback) {
    if (values[flag] === undefined) return fallback;
    if (!/^\d+$/.test(values[flag])) throw Error("Invalid --" + flag);
    return Number(values[flag]);
  }
  if (values.help)
    console.log(
      "csma-ca-lab [--port 4173]\ncsma-ca-lab --events 5000 [--stations 8] [--seed 42]",
    );
  else if (values.events !== undefined) {
    if (values.port !== undefined)
      throw Error("Use --port only with the web lab");
    const sim = new Simulator({
      stations: integer("stations", 20),
      seed: integer("seed", 42),
    });
    console.log(JSON.stringify(sim.run(integer("events")), null, 2));
  } else {
    if (values.seed !== undefined || values.stations !== undefined)
      throw Error("--seed and --stations require --events");
    const page = await readFile(new URL("./docs/index.html", import.meta.url));
    const server = createServer((req, res) => {
      if (
        !["/", "/index.html"].includes(req.url) ||
        !["GET", "HEAD"].includes(req.method)
      )
        return res.writeHead(404).end();
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(page);
    });
    server.on("error", (error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
    server.listen(integer("port", 4173), "127.0.0.1", () =>
      console.log(`WiFi Lab · http://127.0.0.1:${server.address().port}/`),
    );
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
