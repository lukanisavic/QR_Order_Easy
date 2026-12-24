/**
 * F198 (AS-119): HTTP/2 (TLS) ispred `next start`, kao na produkciji. `next start` govori samo HTTP/1.1, gdje
 * pregledač drži najviše 6 veza pa lijene slike čekaju u redu; na HTTP/2 sve idu istovremeno i dijele propusnost s
 * LCP slikom. Bez ovoga lokalno mjerenje prolazi a produkcija ne. Samopotpisani sertifikat se pravi pri pokretanju
 * (openssl) i briše odmah; ništa tajno se ne čuva u repozitorijumu.
 *
 * Pokretanje: node tests/perf/h2-proxy.mjs <port> <port next start-a>
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import http from "node:http";
import http2 from "node:http2";
import { tmpdir } from "node:os";
import path from "node:path";

const [port, upstream] = process.argv.slice(2).map(Number);

const dir = mkdtempSync(path.join(tmpdir(), "perf-h2-"));
const keyFile = path.join(dir, "key.pem");
const certFile = path.join(dir, "cert.pem");
execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1", "-subj", "/CN=localhost", "-keyout", keyFile, "-out", certFile], { stdio: "ignore" });
const tls = { key: readFileSync(keyFile), cert: readFileSync(certFile) };
rmSync(dir, { recursive: true, force: true });

// zaglavlja koja HTTP/2 zabranjuje u odgovoru
const HOP = new Set(["connection", "keep-alive", "transfer-encoding", "upgrade", "proxy-connection"]);
const agent = new http.Agent({ keepAlive: true });

http2
  .createSecureServer(tls, (req, res) => {
    const headers = Object.fromEntries(Object.entries(req.headers).filter(([k]) => !k.startsWith(":") && !HOP.has(k)));
    headers.host = req.headers[":authority"] ?? `localhost:${port}`;
    headers["x-forwarded-proto"] = "https";
    const up = http.request({ host: "localhost", port: upstream, method: req.method, path: req.url, headers, agent }, (r) => {
      res.writeHead(r.statusCode ?? 502, Object.fromEntries(Object.entries(r.headers).filter(([k]) => !HOP.has(k))));
      r.pipe(res);
    });
    up.on("error", () => {
      if (!res.headersSent) res.writeHead(502);
      res.end();
    });
    req.pipe(up);
  })
  .listen(port);
