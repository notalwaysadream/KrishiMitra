import type { ParsedShcResult } from "../types/soil";
import { parseShcText } from "./shcTextParser";

interface TextItemWithCoords {
  str: string;
  transform: number[];
}

/**
 * Safari/WebKit lacks ReadableStream.prototype[Symbol.asyncIterator] in several
 * versions, which causes pdfjs-dist `for await (... of readableStream)` loops to throw.
 */
export function ensureReadableStreamAsyncIterator(): void {
  if (typeof ReadableStream === "undefined") return;
  const proto = ReadableStream.prototype as unknown as Record<symbol, unknown>;
  if (typeof proto[Symbol.asyncIterator] === "function") return;

  proto[Symbol.asyncIterator] = async function* (this: ReadableStream) {
    const reader = this.getReader();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) return;
        yield value;
      }
    } finally {
      reader.releaseLock();
    }
  };
}

async function readPageTextItems(page: {
  streamTextContent: () => ReadableStream<{ items: unknown[] }>;
}): Promise<unknown[]> {
  const items: unknown[] = [];
  const stream = page.streamTextContent();
  const reader = stream.getReader();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value?.items) {
        items.push(...value.items);
      }
    }
  } finally {
    reader.releaseLock();
  }
  return items;
}

export async function parseShcPdfFile(file: File): Promise<ParsedShcResult> {
  ensureReadableStreamAsyncIterator();
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");

  if (typeof document !== "undefined") {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "pdf/pdf.worker.min.mjs",
      document.baseURI
    ).href;
  }

  const buffer = await file.arrayBuffer();
  const data = new Uint8Array(buffer);

  const loadingTask = pdfjs.getDocument({
    data,
    verbosity: 0,
  });

  const pdf = await loadingTask.promise;
  const pageLines: string[] = [];

  try {
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const items = await readPageTextItems(page);
      const rows = new Map<number, Array<{ x: number; text: string }>>();

      for (const item of items) {
        if (!item || typeof item !== "object" || !("str" in item)) continue;
        const typed = item as TextItemWithCoords;
        const text = typed.str.trim();
        if (!text) continue;

        const yBucket = Math.round(typed.transform[5] / 3) * 3;
        const x = typed.transform[4];
        const existing = rows.get(yBucket) ?? [];
        existing.push({ x, text });
        rows.set(yBucket, existing);
      }

      const sortedYs = Array.from(rows.keys()).sort((a, b) => b - a);
      for (const y of sortedYs) {
        const cells = rows.get(y)!;
        cells.sort((a, b) => a.x - b.x);
        pageLines.push(cells.map((c) => c.text).join(" "));
      }
    }
  } finally {
    await pdf.destroy();
  }

  return parseShcText(pageLines.join("\n"), file.name, "pdf");
}
