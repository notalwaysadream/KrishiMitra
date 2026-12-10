import thresholds from "../data/icar_thresholds.json";
import type { NutrientStatus, ParameterDiagnostic, ShcParamKey, ShcValues } from "../types/soil";

export function evaluateSoilHealth(values: ShcValues): ParameterDiagnostic[] {
  const diagnostics: ParameterDiagnostic[] = [];

  // 1. pH
  {
    const cfg = thresholds.ph;
    const v = values.ph;
    let status: NutrientStatus = "missing";
    let statusLabel = "Not Entered";
    let remedy: string | undefined;

    if (v !== null) {
      if (v < cfg.acidicMax) {
        status = "acidic";
        statusLabel = "Acidic";
        remedy = cfg.remedyLow;
      } else if (v >= cfg.highAlkalineMin) {
        status = "alkaline";
        statusLabel = "Strongly Alkaline";
        remedy = cfg.remedyHigh;
      } else if (v > cfg.alkalineMin) {
        status = "alkaline";
        statusLabel = "Mildly Alkaline";
        if (v >= 8.0) remedy = cfg.remedyHigh;
      } else {
        status = "neutral";
        statusLabel = "Neutral";
      }
    }
    diagnostics.push({
      key: "ph",
      label: cfg.shortLabel,
      unit: cfg.unit,
      group: "chemical",
      value: v,
      status,
      statusLabel,
      idealRange: cfg.idealRange,
      remedy,
    });
  }

  // 2. EC
  {
    const cfg = thresholds.ec;
    const v = values.ec;
    let status: NutrientStatus = "missing";
    let statusLabel = "Not Entered";
    let remedy: string | undefined;

    if (v !== null) {
      if (v < cfg.normalMax) {
        status = "neutral";
        statusLabel = "Normal";
      } else if (v <= cfg.marginalMax) {
        status = "medium";
        statusLabel = "Marginal Salinity";
        remedy = cfg.remedyHigh;
      } else {
        status = "saline";
        statusLabel = "Saline / High";
        remedy = cfg.remedyHigh;
      }
    }
    diagnostics.push({
      key: "ec",
      label: cfg.shortLabel,
      unit: cfg.unit,
      group: "chemical",
      value: v,
      status,
      statusLabel,
      idealRange: cfg.idealRange,
      remedy,
    });
  }

  // 3. Organic Carbon + N, P, K (Low / Medium / High)
  const lhmKeys: Array<"oc" | "n" | "p" | "k"> = ["oc", "n", "p", "k"];
  for (const key of lhmKeys) {
    const cfg = thresholds[key];
    const v = values[key];
    let status: NutrientStatus = "missing";
    let statusLabel = "Not Entered";
    let remedy: string | undefined;

    if (v !== null) {
      if (v < cfg.lowMax) {
        status = "low";
        statusLabel = "Low";
        remedy = cfg.remedyLow;
      } else if (v <= cfg.highMin) {
        status = "medium";
        statusLabel = "Medium";
      } else {
        status = "high";
        statusLabel = "High";
        if ("remedyHigh" in cfg && cfg.remedyHigh) {
          remedy = cfg.remedyHigh;
        }
      }
    }
    diagnostics.push({
      key,
      label: cfg.shortLabel,
      unit: cfg.unit,
      group: cfg.group as "chemical" | "macro",
      value: v,
      status,
      statusLabel,
      idealRange: cfg.idealRange,
      remedy,
    });
  }

  // 4. Secondary & Micronutrients (Deficient / Sufficient)
  const microKeys: Array<Extract<ShcParamKey, "s" | "zn" | "fe" | "cu" | "mn" | "b">> = [
    "s",
    "zn",
    "fe",
    "cu",
    "mn",
    "b",
  ];
  for (const key of microKeys) {
    const cfg = thresholds[key];
    const v = values[key];
    let status: NutrientStatus = "missing";
    let statusLabel = "Not Entered";
    let remedy: string | undefined;

    if (v !== null) {
      if (v < cfg.sufficientMin) {
        status = "deficient";
        statusLabel = "Deficient";
        remedy = cfg.remedyLow;
      } else {
        status = "sufficient";
        statusLabel = "Sufficient";
      }
    }
    diagnostics.push({
      key,
      label: cfg.shortLabel,
      unit: cfg.unit,
      group: "micro",
      value: v,
      status,
      statusLabel,
      idealRange: cfg.idealRange,
      remedy,
    });
  }

  return diagnostics;
}
