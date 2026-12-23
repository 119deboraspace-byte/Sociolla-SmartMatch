// Buat sertifikat self-signed lokal (.cert/) untuk preview HTTPS, agar kamera
// (getUserMedia) juga bisa diakses dari perangkat lain di jaringan lokal.
// Jalankan: node scripts/generate-cert.mjs [--force]

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const certDir = resolve(root, ".cert");
const keyPath = resolve(certDir, "localhost-key.pem");
const certPath = resolve(certDir, "localhost-cert.pem");
const force = process.argv.includes("--force");

if (!force && existsSync(keyPath) && existsSync(certPath)) {
  console.log("Sertifikat HTTPS lokal sudah ada di .cert/ (pakai --force untuk membuat ulang).");
  process.exit(0);
}

const opensslCandidates = [
  process.env.OPENSSL_PATH,
  "C:\\Program Files\\Git\\usr\\bin\\openssl.exe",
  "C:\\Program Files\\Git\\mingw64\\bin\\openssl.exe",
  "C:\\laragon\\bin\\git\\usr\\bin\\openssl.exe",
  "C:\\laragon\\bin\\git\\mingw64\\bin\\openssl.exe",
  "/usr/bin/openssl",
  "/usr/local/bin/openssl",
  "openssl",
].filter(Boolean);

function findOpenssl() {
  for (const candidate of opensslCandidates) {
    if (candidate === "openssl" || existsSync(candidate)) return candidate;
  }
  return null;
}

const openssl = findOpenssl();
if (!openssl) {
  console.error("OpenSSL tidak ditemukan. Pasang OpenSSL atau isi OPENSSL_PATH di environment.");
  process.exit(1);
}

const ips = new Set(["127.0.0.1"]);
for (const addresses of Object.values(networkInterfaces())) {
  for (const address of addresses ?? []) {
    if (address.family === "IPv4" && !address.internal) ips.add(address.address);
  }
}
const sanEntries = ["DNS:localhost", ...[...ips].map((ip) => `IP:${ip}`)];

mkdirSync(certDir, { recursive: true });
try {
  execFileSync(
    openssl,
    [
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-keyout",
      keyPath,
      "-out",
      certPath,
      "-days",
      "365",
      "-subj",
      "/CN=Smart-Match Local Preview",
      "-addext",
      `subjectAltName=${sanEntries.join(",")}`,
    ],
    { stdio: "pipe" },
  );
} catch (error) {
  console.error("Gagal membuat sertifikat HTTPS lokal.");
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}

console.log("Sertifikat HTTPS lokal dibuat di .cert/ untuk:");
for (const entry of sanEntries) console.log(`  - ${entry}`);
