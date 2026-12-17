// Copies the pdf.js files the PDF viewer loads at run time (the worker, CMaps,
// standard fonts, ICC profiles and the WebAssembly decoders with their plain-JS
// fallbacks) from node_modules/pdfjs-dist into public/pdfjs/, so they are
// served from this site rather than a CDN. Runs before dev and build and after
// install, which keeps the files in step with the installed pdfjs-dist; the
// output folder is gitignored.
//
// The legacy build is used (see the pdfjs-dist alias in next.config.ts): the
// modern build relies on JavaScript features only the newest browsers have.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);

let pdfjsRoot;
try {
  pdfjsRoot = path.dirname(require.resolve("pdfjs-dist/package.json", { paths: [root] }));
} catch {
  console.warn("copy-pdfjs-assets: pdfjs-dist is not installed; skipping.");
  process.exit(0);
}

const { version } = require(path.join(pdfjsRoot, "package.json"));
const target = path.join(root, "public", "pdfjs");

rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });

const copies = [
  ["legacy/build/pdf.worker.min.mjs", "pdf.worker.min.mjs"],
  ["cmaps", "cmaps"],
  ["standard_fonts", "standard_fonts"],
  ["iccs", "iccs"],
  ["wasm", "wasm"],
];

for (const [from, to] of copies) {
  const source = path.join(pdfjsRoot, from);
  if (!existsSync(source)) {
    console.error(`copy-pdfjs-assets: missing ${from} in pdfjs-dist ${version}.`);
    process.exit(1);
  }
  cpSync(source, path.join(target, to), { recursive: true });
}

writeFileSync(path.join(target, "VERSION"), `${version}\n`);
console.log(`copy-pdfjs-assets: pdfjs-dist ${version} -> public/pdfjs/`);
