import type { CalibrationAnchor, ClimateVector, ModelMetadata, ShcValues } from "../types/soil";

export function calibrateShcNutrient(value: number, anchor: CalibrationAnchor): number {
  const v = Math.max(0, value);
  if (v <= anchor.shcLowMax) {
    const t = v / anchor.shcLowMax;
    return anchor.modelMin + t * (anchor.modelLowMax - anchor.modelMin);
  }
  if (v <= anchor.shcMedMax) {
    const t = (v - anchor.shcLowMax) / (anchor.shcMedMax - anchor.shcLowMax);
    return anchor.modelLowMax + t * (anchor.modelMedMax - anchor.modelLowMax);
  }
  const t = Math.min(1, (v - anchor.shcMedMax) / (anchor.shcCap - anchor.shcMedMax));
  return anchor.modelMedMax + t * (anchor.modelMax - anchor.modelMedMax);
}

export interface ModelFeatureVector {
  features: Float32Array;
  calibratedValues: {
    n: number;
    p: number;
    k: number;
    temperature: number;
    humidity: number;
    ph: number;
    rainfall: number;
  };
  usedFallbacks: string[];
}

export function buildModelFeatureVector(
  shc: ShcValues,
  climate: ClimateVector,
  meta: ModelMetadata,
  testTimingAdjustment = 1.0
): ModelFeatureVector {
  const usedFallbacks: string[] = [];

  const rawN = shc.n ?? (usedFallbacks.push("N"), 280);
  const rawP = shc.p ?? (usedFallbacks.push("P"), 15);
  const rawK = shc.k ?? (usedFallbacks.push("K"), 180);
  const ph = Math.min(9.9, Math.max(3.5, shc.ph ?? (usedFallbacks.push("pH"), 7.0)));

  const adjustedN = rawN * testTimingAdjustment;

  const calN =
    meta.unitMode === "shc_kg_ha"
      ? adjustedN
      : calibrateShcNutrient(adjustedN, meta.shcCalibrationAnchors.N);
  const calP =
    meta.unitMode === "shc_kg_ha"
      ? rawP
      : calibrateShcNutrient(rawP, meta.shcCalibrationAnchors.P);
  const calK =
    meta.unitMode === "shc_kg_ha"
      ? rawK
      : calibrateShcNutrient(rawK, meta.shcCalibrationAnchors.K);

  const calibratedValues = {
    n: Number(calN.toFixed(2)),
    p: Number(calP.toFixed(2)),
    k: Number(calK.toFixed(2)),
    temperature: climate.temperature,
    humidity: climate.humidity,
    ph,
    rainfall: climate.rainfall,
  };

  // Feature order matches ml/train.py: ["N", "P", "K", "temperature", "humidity", "ph", "rainfall"]
  const features = new Float32Array([
    calibratedValues.n,
    calibratedValues.p,
    calibratedValues.k,
    calibratedValues.temperature,
    calibratedValues.humidity,
    calibratedValues.ph,
    calibratedValues.rainfall,
  ]);

  return { features, calibratedValues, usedFallbacks };
}
