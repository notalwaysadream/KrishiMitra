import indiaClimate from "../data/india_climate.json";
import type { ParsedShcResult, ShcParamKey, ShcValues } from "../types/soil";

export function createEmptyShcValues(): ShcValues {
  return {
    ph: null,
    ec: null,
    oc: null,
    n: null,
    p: null,
    k: null,
    s: null,
    zn: null,
    fe: null,
    cu: null,
    mn: null,
    b: null,
  };
}

interface ParamRule {
  key: ShcParamKey;
  patterns: RegExp[];
  min: number;
  max: number;
  unitHint?: RegExp;
}

const PARAM_RULES: ParamRule[] = [
  {
    key: "ph",
    patterns: [/\bsoil\s*reaction\b/i, /\bsoil\s*ph\b/i, /\bph\b/i],
    min: 2.5,
    max: 11.5,
  },
  {
    key: "ec",
    patterns: [/\belectrical\s*conductivity\b/i, /\bec\b/i],
    min: 0.0,
    max: 25.0,
    unitHint: /ds\/m|ms\/cm/i,
  },
  {
    key: "oc",
    patterns: [/\borganic\s*carbon\b/i, /\borg\.?\s*carbon\b/i, /\boc\b/i],
    min: 0.01,
    max: 10.0,
    unitHint: /%/,
  },
  {
    key: "n",
    patterns: [
      /\bavailable\s*nitrogen\b/i,
      /\bnitrogen\b/i,
      /\bav\.?\s*n\b/i,
      /\bn\s*\(\s*kg\/ha\s*\)/i,
    ],
    min: 1,
    max: 2000,
    unitHint: /kg\/ha/i,
  },
  {
    key: "p",
    patterns: [
      /\bavailable\s*phosphor(?:us|ous)\b/i,
      /\bphosphor(?:us|ous)\b/i,
      /\bp2o5\b/i,
      /\bav\.?\s*p\b/i,
      /\bp\s*\(\s*kg\/ha\s*\)/i,
    ],
    min: 0.5,
    max: 500,
    unitHint: /kg\/ha/i,
  },
  {
    key: "k",
    patterns: [
      /\bavailable\s*potassium\b/i,
      /\bpotassium\b/i,
      /\bk2o\b/i,
      /\bav\.?\s*k\b/i,
      /\bk\s*\(\s*kg\/ha\s*\)/i,
    ],
    min: 1,
    max: 2000,
    unitHint: /kg\/ha/i,
  },
  {
    key: "s",
    patterns: [
      /\bavailable\s*sulphur\b/i,
      /\bsulphur\b/i,
      /\bsulfur\b/i,
      /\bs\s*\(\s*(?:ppm|mg\/kg)\s*\)/i,
    ],
    min: 0.1,
    max: 300,
    unitHint: /ppm|mg\/kg/i,
  },
  {
    key: "zn",
    patterns: [/\bavailable\s*zinc\b/i, /\bzinc\b/i, /\bzn\b/i],
    min: 0.01,
    max: 100,
    unitHint: /ppm|mg\/kg/i,
  },
  {
    key: "fe",
    patterns: [/\bavailable\s*iron\b/i, /\biron\b/i, /\bfe\b/i],
    min: 0.05,
    max: 500,
    unitHint: /ppm|mg\/kg/i,
  },
  {
    key: "cu",
    patterns: [/\bavailable\s*copper\b/i, /\bcopper\b/i, /\bcu\b/i],
    min: 0.01,
    max: 100,
    unitHint: /ppm|mg\/kg/i,
  },
  {
    key: "mn",
    patterns: [/\bavailable\s*manganese\b/i, /\bmanganese\b/i, /\bmn\b/i],
    min: 0.05,
    max: 500,
    unitHint: /ppm|mg\/kg/i,
  },
  {
    key: "b",
    patterns: [/\bavailable\s*boron\b/i, /\bboron\b/i, /\bb\s*\(\s*(?:ppm|mg\/kg)\s*\)/i],
    min: 0.01,
    max: 50,
    unitHint: /ppm|mg\/kg/i,
  },
];

function extractNumericFromRemainder(remainder: string, rule: ParamRule): number | null {
  const cleaned = remainder
    .replace(/\([^)]*\)/g, " ")
    .replace(/\b\d+(?:\.\d+)?\s*[-–]\s*\d+(?:\.\d+)?\b/g, " ");

  if (rule.unitHint) {
    const withUnit = cleaned.match(
      new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(?:${rule.unitHint.source})`, "i")
    );
    if (withUnit) {
      const val = Number.parseFloat(withUnit[1]);
      if (Number.isFinite(val) && val >= rule.min && val <= rule.max) {
        return val;
      }
    }
  }

  const matches = cleaned.matchAll(/(?<![<>]\s*)\b(\d+(?:\.\d+)?)\b/g);
  for (const m of matches) {
    const val = Number.parseFloat(m[1]);
    if (Number.isFinite(val) && val >= rule.min && val <= rule.max) {
      return val;
    }
  }
  return null;
}

const DISTRICT_ALIASES: Record<string, string> = {
  bangalore: "Bengaluru Urban",
  bengaluru: "Bengaluru Urban",
  mysore: "Mysuru",
  mangalore: "Dakshina Kannada (Mangaluru)",
  gurgaon: "Gurugram",
  allahabad: "Prayagraj",
  trivandrum: "Thiruvananthapuram",
  kochi: "Ernakulam (Kochi)",
  cochin: "Ernakulam (Kochi)",
  calcutta: "Kolkata",
  bombay: "Mumbai",
  madras: "Chennai",
  baroda: "Vadodara",
  noida: "Gautam Buddha Nagar (Noida)",
};

function detectLocation(text: string): { state?: string; district?: string } {
  const lower = text.toLowerCase();
  const states = Object.keys(indiaClimate) as Array<keyof typeof indiaClimate>;
  let detectedState: string | undefined;
  let detectedDistrict: string | undefined;

  for (const state of states) {
    const escaped = state.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp(`\\b${escaped}\\b`, "i").test(lower)) {
      detectedState = state;
      const districts = indiaClimate[state].districts;
      for (const dist of districts) {
        if (dist === "State Average") continue;
        const primaryName = dist.replace(/\s*\([^)]*\)/g, "").trim();
        const dEsc = primaryName.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        if (new RegExp(`\\b${dEsc}\\b`, "i").test(lower)) {
          detectedDistrict = dist;
          break;
        }
      }
      if (!detectedDistrict) {
        for (const [alias, canonical] of Object.entries(DISTRICT_ALIASES)) {
          if (new RegExp(`\\b${alias}\\b`, "i").test(lower) && districts.includes(canonical)) {
            detectedDistrict = canonical;
            break;
          }
        }
      }
      break;
    }
  }

  return { state: detectedState, district: detectedDistrict };
}

export function parseShcText(
  rawText: string,
  sourceName: string,
  sourceType: "pdf" | "csv" | "json" | "sample" | "manual" = "pdf"
): ParsedShcResult {
  const values = createEmptyShcValues();
  const matchedFields: ShcParamKey[] = [];
  const warnings: string[] = [];

  const normalized = rawText.replace(/\r/g, "\n");
  const lines = normalized
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  for (const line of lines) {
    const body = line.replace(/^\d{1,2}[.)]?\s+/, "");

    for (const rule of PARAM_RULES) {
      if (values[rule.key] !== null) continue;

      for (const pattern of rule.patterns) {
        const match = body.match(pattern);
        if (!match || match.index === undefined) continue;

        const remainder = body.slice(match.index + match[0].length);
        const extracted = extractNumericFromRemainder(remainder, rule);
        if (extracted !== null) {
          values[rule.key] = extracted;
          matchedFields.push(rule.key);
          break;
        }
      }
    }
  }

  const { state, district } = detectLocation(normalized);
  const dateMatch = normalized.match(
    /(?:date|tested\s*on|sample\s*date)\s*[:\-]?\s*(\d{2,4}[-/]\d{2}[-/]\d{2,4})/i
  );
  const sampleMatch = normalized.match(
    /(?:sample\s*(?:no|id|#)|card\s*(?:no|id))\s*[:\-]?\s*([A-Z0-9\/-]{4,})/i
  );

  if (normalized.trim().length < 40) {
    warnings.push(
      "This PDF appears to be a scanned image without selectable text. Enter values manually below or test with a sample Soil Health Card."
    );
  } else if (matchedFields.length === 0) {
    warnings.push(
      "Could not recognize standard Soil Health Card parameter labels in this PDF. Please enter or verify values manually below."
    );
  } else if (matchedFields.length < 6) {
    warnings.push(
      `Extracted ${matchedFields.length} of 12 parameters automatically. Please fill in the remaining highlighted fields before running the advisor.`
    );
  }

  return {
    sourceName,
    sourceType,
    values,
    matchedFields,
    detectedState: state,
    detectedDistrict: district,
    detectedDate: dateMatch?.[1],
    sampleId: sampleMatch?.[1],
    warnings,
    rawTextPreview: lines.slice(0, 14).join("\n"),
  };
}
