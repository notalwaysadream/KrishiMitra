import { describe, expect, it } from "vitest";
import { parseCsvOrJsonText } from "../parsers/csvJsonParser";
import { ensureReadableStreamAsyncIterator } from "../parsers/shcPdfParser";
import { parseShcText } from "../parsers/shcTextParser";

const SAMPLE_SHC_PDF_TEXT = `
GOVERNMENT OF INDIA - SOIL HEALTH CARD
Sample No: SHC/PB/2026/0419
Sample Date: 2026-05-18
State: Punjab   District: Ludhiana
1. Soil Reaction (pH) (1:2.5) 7.20 6.5 - 8.5 Normal
2. Electrical Conductivity (EC) 0.25 dS/m < 1.0 Normal
3. Organic Carbon (OC) 0.38 % 0.50 - 0.75 Low
4. Available Nitrogen (N) 210.5 kg/ha 280 - 560 Low
5. Available Phosphorus (P) 14.2 kg/ha 10 - 25 Medium
6. Available Potassium (K) 245.0 kg/ha 120 - 280 Medium
7. Available Sulphur (S) 8.4 ppm > 10 Deficient
8. Available Zinc (Zn) 0.42 ppm > 0.6 Deficient
9. Available Iron (Fe) 6.10 ppm > 4.5 Sufficient
10. Available Copper (Cu) 0.35 ppm > 0.2 Sufficient
11. Available Manganese (Mn) 3.20 ppm > 2.0 Sufficient
12. Available Boron (B) 0.48 ppm > 0.5 Deficient
`;

describe("parseShcText", () => {
  it("extracts all 12 SHC values and state/district from realistic SHC table text", () => {
    const res = parseShcText(SAMPLE_SHC_PDF_TEXT, "ludhiana_shc.pdf", "pdf");

    expect(res.matchedFields).toHaveLength(12);
    expect(res.values.ph).toBeCloseTo(7.2);
    expect(res.values.ec).toBeCloseTo(0.25);
    expect(res.values.oc).toBeCloseTo(0.38);
    expect(res.values.n).toBeCloseTo(210.5);
    expect(res.values.p).toBeCloseTo(14.2);
    expect(res.values.k).toBeCloseTo(245.0);
    expect(res.values.s).toBeCloseTo(8.4);
    expect(res.values.zn).toBeCloseTo(0.42);
    expect(res.values.fe).toBeCloseTo(6.1);
    expect(res.values.cu).toBeCloseTo(0.35);
    expect(res.values.mn).toBeCloseTo(3.2);
    expect(res.values.b).toBeCloseTo(0.48);
    expect(res.detectedState).toBe("Punjab");
    expect(res.detectedDistrict).toBe("Ludhiana");
    expect(res.warnings).toHaveLength(0);
  });

  it("resolves alternate city aliases such as Bangalore -> Bengaluru Urban", () => {
    const res = parseShcText(
      "State: Karnataka\nDistrict: Bangalore\npH 6.4\nNitrogen 310 kg/ha\n",
      "blr.pdf",
      "pdf"
    );
    expect(res.detectedState).toBe("Karnataka");
    expect(res.detectedDistrict).toBe("Bengaluru Urban");
  });

  it("warns gracefully when PDF text is empty (scanned card)", () => {
    const res = parseShcText("   ", "scanned.pdf", "pdf");
    expect(res.matchedFields).toHaveLength(0);
    expect(res.warnings[0]).toMatch(/scanned image/i);
  });
});

describe("parseCsvOrJsonText", () => {
  it("parses wide CSV format with state and district", () => {
    const csv = "State,District,pH,EC,OC,N,P,K\nMaharashtra,Nagpur,7.8,0.28,0.46,215,8.5,325\n";
    const res = parseCsvOrJsonText(csv, "nagpur.csv");
    expect(res.detectedState).toBe("Maharashtra");
    expect(res.detectedDistrict).toBe("Nagpur");
    expect(res.values.n).toBe(215);
    expect(res.values.p).toBe(8.5);
    expect(res.values.k).toBe(325);
  });

  it("parses tall key-value CSV format", () => {
    const csv = "Parameter,Value\npH,6.4\nAvailable Nitrogen,310\nZinc,0.5\n";
    const res = parseCsvOrJsonText(csv, "tall.csv");
    expect(res.values.ph).toBe(6.4);
    expect(res.values.n).toBe(310);
    expect(res.values.zn).toBe(0.5);
  });

  it("parses JSON format", () => {
    const json = JSON.stringify({ state: "Karnataka", ph: 5.9, n: 295, p: 15, k: 175 });
    const res = parseCsvOrJsonText(json, "card.json");
    expect(res.detectedState).toBe("Karnataka");
    expect(res.values.ph).toBe(5.9);
    expect(res.values.n).toBe(295);
  });
});

describe("ensureReadableStreamAsyncIterator", () => {
  it("installs Symbol.asyncIterator polyfill on ReadableStream when missing", async () => {
    const proto = ReadableStream.prototype as unknown as Record<symbol, unknown>;
    const original = proto[Symbol.asyncIterator];
    try {
      delete proto[Symbol.asyncIterator];
      ensureReadableStreamAsyncIterator();
      expect(typeof proto[Symbol.asyncIterator]).toBe("function");

      const stream = new ReadableStream<string>({
        start(controller) {
          controller.enqueue("a");
          controller.enqueue("b");
          controller.close();
        },
      });
      const collected: string[] = [];
      for await (const chunk of stream as unknown as AsyncIterable<string>) {
        collected.push(chunk);
      }
      expect(collected).toEqual(["a", "b"]);
    } finally {
      if (original) {
        proto[Symbol.asyncIterator] = original;
      }
    }
  });
});
