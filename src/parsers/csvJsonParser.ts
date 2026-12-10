import type { ParsedShcResult, ShcParamKey } from "../types/soil";
import { createEmptyShcValues } from "./shcTextParser";

const KEY_ALIASES: Record<string, ShcParamKey> = {
  ph: "ph",
  soil_ph: "ph",
  ec: "ec",
  electrical_conductivity: "ec",
  oc: "oc",
  organic_carbon: "oc",
  n: "n",
  nitrogen: "n",
  available_nitrogen: "n",
  p: "p",
  phosphorus: "p",
  phosphorous: "p",
  available_phosphorus: "p",
  k: "k",
  potassium: "k",
  available_potassium: "k",
  s: "s",
  sulphur: "s",
  sulfur: "s",
  zn: "zn",
  zinc: "zn",
  fe: "fe",
  iron: "fe",
  cu: "cu",
  copper: "cu",
  mn: "mn",
  manganese: "mn",
  b: "b",
  boron: "b",
};

function normalizeHeader(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\([^)]*\)/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function parseCsvOrJsonText(
  text: string,
  fileName: string
): ParsedShcResult {
  const trimmed = text.trim();
  const values = createEmptyShcValues();
  const matchedFields: ShcParamKey[] = [];
  const warnings: string[] = [];

  if (fileName.toLowerCase().endsWith(".json") || trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      const rawObj = JSON.parse(trimmed);
      const record = Array.isArray(rawObj) ? rawObj[0] : rawObj?.values ?? rawObj;
      if (record && typeof record === "object") {
        for (const [k, v] of Object.entries(record)) {
          const mapped = KEY_ALIASES[normalizeHeader(k)];
          const num = typeof v === "number" ? v : Number.parseFloat(String(v));
          if (mapped && Number.isFinite(num)) {
            values[mapped] = num;
            matchedFields.push(mapped);
          }
        }
        return {
          sourceName: fileName,
          sourceType: "json",
          values,
          matchedFields,
          detectedState: typeof record.state === "string" ? record.state : undefined,
          detectedDistrict: typeof record.district === "string" ? record.district : undefined,
          warnings:
            matchedFields.length === 0
              ? ["JSON parsed, but no Soil Health Card nutrient keys were matched."]
              : [],
        };
      }
    } catch {
      return {
        sourceName: fileName,
        sourceType: "json",
        values,
        matchedFields,
        warnings: ["Invalid JSON syntax. Please check the file or enter values manually."],
      };
    }
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    warnings.push("CSV needs a header row and at least one data row.");
    return { sourceName: fileName, sourceType: "csv", values, matchedFields, warnings };
  }

  const splitRow = (row: string) => row.split(",").map((cell) => cell.trim().replace(/^"|"$/g, ""));
  const headers = splitRow(lines[0]);
  const firstRow = splitRow(lines[1]);

  // Support both wide CSV (columns = N,P,K,pH...) and tall key-value CSV (Parameter, Value)
  const normHeaders = headers.map(normalizeHeader);
  const isTall =
    normHeaders.includes("parameter") ||
    normHeaders.includes("soil_test_parameter") ||
    (headers.length <= 4 && !normHeaders.some((h) => h in KEY_ALIASES));

  let detectedState: string | undefined;
  let detectedDistrict: string | undefined;

  if (isTall) {
    for (const line of lines.slice(1)) {
      const cols = splitRow(line);
      if (cols.length < 2) continue;
      const mapped = KEY_ALIASES[normalizeHeader(cols[0])];
      const num = Number.parseFloat(cols[1]);
      if (mapped && Number.isFinite(num) && values[mapped] === null) {
        values[mapped] = num;
        matchedFields.push(mapped);
      }
    }
  } else {
    headers.forEach((h, idx) => {
      const norm = normalizeHeader(h);
      const cell = firstRow[idx];
      if (!cell) return;
      if (norm === "state" || norm === "state_name") detectedState = cell;
      if (norm === "district" || norm === "district_name") detectedDistrict = cell;

      const mapped = KEY_ALIASES[norm];
      const num = Number.parseFloat(cell);
      if (mapped && Number.isFinite(num) && values[mapped] === null) {
        values[mapped] = num;
        matchedFields.push(mapped);
      }
    });
  }

  if (matchedFields.length === 0) {
    warnings.push("No recognizable nutrient columns (pH, EC, OC, N, P, K...) found in CSV.");
  }

  return {
    sourceName: fileName,
    sourceType: "csv",
    values,
    matchedFields,
    detectedState,
    detectedDistrict,
    warnings,
  };
}
