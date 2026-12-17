import { page } from "./docs/page.ts";

/** Serve the simulator on the loopback interface. */
export function serveLab(port: number = 4190): Deno.HttpServer<Deno.NetAddr> {
  return Deno.serve({ hostname: "127.0.0.1", port }, (request) => {
    const { pathname } = new URL(request.url);
    if (!["/", "/index.html"].includes(pathname)) {
      return new Response(null, { status: 404 });
    }
    return new Response(page, {
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  });
}

if (import.meta.main) serveLab(Number(Deno.args[0] ?? 4190));
