/**
 * F230 (AS-119): posrednik između aplikacije i lokalnog Supabase steka, da mjerenje može imati spor prvi upit u bazu
 * (kao prvi gost poslije objave ili pauze). Sve prosljeđuje kakvo jeste; kašnjenje se traži za samo jedan, sljedeći poziv
 * get_guest_menu: POST /__delay?ms=1100. GET /__delay vraća koliko je poziva do sada zadržano.
 *
 * Pokretanje: node tests/perf/db-delay-proxy.mjs <port> <adresa lokalnog Supabase-a>
 */
import http from "node:http";

const port = Number(process.argv[2]);
const upstream = new URL(process.argv[3]);
let nextDelayMs = 0;
let delayed = 0;

http
  .createServer((req, res) => {
    const url = new URL(req.url, "http://proxy");
    if (url.pathname === "/__delay") {
      if (req.method === "POST") nextDelayMs = Number(url.searchParams.get("ms")) || 0;
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ delayed, pendingMs: nextDelayMs }));
      return;
    }
    let wait = 0;
    if (nextDelayMs && url.pathname === "/rest/v1/rpc/get_guest_menu") {
      wait = nextDelayMs;
      nextDelayMs = 0;
      delayed += 1;
    }
    setTimeout(() => {
      const up = http.request(
        { host: upstream.hostname, port: upstream.port, method: req.method, path: req.url, headers: { ...req.headers, host: upstream.host } },
        (r) => {
          res.writeHead(r.statusCode ?? 502, r.headers);
          r.pipe(res);
        },
      );
      up.on("error", () => {
        if (!res.headersSent) res.writeHead(502);
        res.end();
      });
      req.pipe(up);
    }, wait);
  })
  .listen(port, "127.0.0.1");
