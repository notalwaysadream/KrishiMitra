import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

// 1. Copy ONNX Runtime CPU WASM assets to public/ort/
const ortSrcDir = path.join(rootDir, "node_modules", "onnxruntime-web", "dist");
const ortDestDir = path.join(rootDir, "public", "ort");

if (fs.existsSync(ortSrcDir)) {
  fs.rmSync(ortDestDir, { recursive: true, force: true });
  fs.mkdirSync(ortDestDir, { recursive: true });
  for (const file of ["ort-wasm-simd-threaded.wasm", "ort-wasm-simd-threaded.mjs"]) {
    const src = path.join(ortSrcDir, file);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(ortDestDir, file));
    }
  }
  console.log("[copy-assets] Copied ONNX Runtime WASM assets to public/ort/");
} else {
  console.warn("[copy-assets] onnxruntime-web/dist not found yet; skipping.");
}

// 2. Copy legacy PDF.js worker to public/pdf/ for reliable cross-browser dev & prod serving
const pdfWorkerSrc = path.join(
  rootDir,
  "node_modules",
  "pdfjs-dist",
  "legacy",
  "build",
  "pdf.worker.min.mjs"
);
const pdfDestDir = path.join(rootDir, "public", "pdf");

if (fs.existsSync(pdfWorkerSrc)) {
  fs.rmSync(pdfDestDir, { recursive: true, force: true });
  fs.mkdirSync(pdfDestDir, { recursive: true });
  fs.copyFileSync(pdfWorkerSrc, path.join(pdfDestDir, "pdf.worker.min.mjs"));
  console.log("[copy-assets] Copied legacy PDF.js worker to public/pdf/");
} else {
  console.warn("[copy-assets] pdfjs-dist legacy worker not found yet; skipping.");
}
