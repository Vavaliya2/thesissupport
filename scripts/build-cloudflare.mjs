import { cp, copyFile, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "dist");
const publicFiles = [
  "index.html",
  "audit.html",
  "privacy.html",
  "thanks.html",
  "site-config.js",
  "thesis-submission-checklist.pdf",
  "_routes.json"
];

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const file of publicFiles) {
  await copyFile(path.join(root, file), path.join(out, file));
}
await cp(path.join(root, "assets"), path.join(out, "assets"), { recursive: true });
console.log("Cloudflare Pages static assets copied to dist; backend source excluded.");
