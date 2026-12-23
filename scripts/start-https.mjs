// Server preview HTTPS lokal di atas build produksi Next.js.
// Kamera browser (getUserMedia) hanya bisa diakses di secure context: HTTPS atau localhost.
// Jalankan setelah `npm run build`: npm run start:https (default https://localhost:3443).

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:https";
import { networkInterfaces } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const certDir = resolve(root, ".cert");
const keyPath = resolve(certDir, "localhost-key.pem");
const certPath = resolve(certDir, "localhost-cert.pem");
const port = Number(process.env.HTTPS_PORT || 3443);
const hostname = process.env.HTTPS_HOST || "0.0.0.0";

if (!existsSync(keyPath) || !existsSync(certPath)) {
  console.log("Sertifikat HTTPS belum ada, membuat sertifikat self-signed lokal…");
  execFileSync(process.execPath, [resolve(root, "scripts", "generate-cert.mjs")], {
    cwd: root,
    stdio: "inherit",
  });
}

process.chdir(root);
process.env.NODE_ENV = process.env.NODE_ENV || "production";

const { default: next } = await import("next");
const app = next({ dev: false, dir: root, hostname, port });
const handle = app.getRequestHandler();
await app.prepare();

const server = createServer(
  { key: readFileSync(keyPath), cert: readFileSync(certPath) },
  (req, res) => {
    Promise.resolve(handle(req, res)).catch((error) => {
      console.error("Request HTTPS gagal:", error instanceof Error ? error.message : error);
      if (!res.headersSent) res.statusCode = 500;
      res.end("Terjadi kesalahan server.");
    });
  },
);

server.listen(port, hostname, () => {
  console.log(`> Preview HTTPS siap (self-signed, terima peringatan sertifikat di browser):`);
  console.log(`  - https://localhost:${port}`);
  for (const addresses of Object.values(networkInterfaces())) {
    for (const address of addresses ?? []) {
      if (address.family === "IPv4" && !address.internal) {
        console.log(`  - https://${address.address}:${port}`);
      }
    }
  }
});

function shutdown() {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref();
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
