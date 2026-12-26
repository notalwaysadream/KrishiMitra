import { describe, expect, it } from "vitest";
import metadata from "../../public/models/model_metadata.json";
import cropAgronomy from "../data/crop_agronomy.json";
import { getRegionalClimate, rankCropsWithAgronomy } from "../engine/agronomy";
import { evaluateSoilHealth } from "../engine/soilHealth";
import { buildModelFeatureVector, calibrateShcNutrient } from "../engine/unitCalibrator";
import type { FieldContext, ModelMetadata, ShcValues } from "../types/soil";

const BASE_SHC: ShcValues = {
  ph: 7.2,
  ec: 0.3,
  oc: 0.38,
  n: 210,
  p: 14,
  k: 210,
  s: 8.5,
  zn: 0.42,
  fe: 6.1,
  cu: 0.35,
  mn: 3.2,
  b: 0.48,
};

const BASE_CONTEXT: FieldContext = {
  state: "Maharashtra",
  district: "Nagpur",
  season: "kharif",
  irrigation: "rainfed",
  useCustomWeather: false,
  customWeather: { temperature: 27.5, humidity: 77, rainfall: 155 },
  useFieldHistory: false,
  previousCrop: "none",
  harvestTiming: "1_to_3_months",
  testTiming: "after_last_harvest",
};

describe("unitCalibrator", () => {
  it("calibrates SHC kg/ha monotonically across Low, Medium, High anchors", () => {
    const nAnchor = (metadata as ModelMetadata).shcCalibrationAnchors.N;
    const low = calibrateShcNutrient(140, nAnchor);
    const med = calibrateShcNutrient(400, nAnchor);
    const high = calibrateShcNutrient(700, nAnchor);

    expect(low).toBeLessThan(med);
    expect(med).toBeLessThan(high);
    expect(high).toBeLessThanOrEqual(nAnchor.modelMax);
  });

  it("applies nitrogen drawdown factor when testTiming is before last harvest", () => {
    const climate = { temperature: 28, humidity: 75, rainfall: 150 };
    const normal = buildModelFeatureVector(BASE_SHC, climate, metadata as ModelMetadata, 1.0);
    const stale = buildModelFeatureVector(BASE_SHC, climate, metadata as ModelMetadata, 0.85);
    expect(stale.calibratedValues.n).toBeLessThan(normal.calibratedValues.n);
  });
});

describe("evaluateSoilHealth", () => {
  it("flags low OC, low N, deficient Zn/S/B and neutral pH", () => {
    const diag = evaluateSoilHealth(BASE_SHC);
    const byKey = Object.fromEntries(diag.map((d) => [d.key, d]));

    expect(byKey.ph.status).toBe("neutral");
    expect(byKey.oc.status).toBe("low");
    expect(byKey.n.status).toBe("low");
    expect(byKey.zn.status).toBe("deficient");
    expect(byKey.zn.remedy).toMatch(/Zinc Sulphate/i);
  });
});

describe("rankCropsWithAgronomy", () => {
  it("penalizes apple outside Himalayan states and boosts pulses after cereal rotation", () => {
    const probs: Record<string, number> = {
      apple: 0.45,
      rice: 0.3,
      pigeonpeas: 0.28,
      cotton: 0.25,
      chickpea: 0.2,
    };

    const withHistory: FieldContext = {
      ...BASE_CONTEXT,
      useFieldHistory: true,
      previousCrop: "cereal",
      harvestTiming: "under_1_month",
      testTiming: "before_last_harvest",
    };

    const ranked = rankCropsWithAgronomy(
      probs,
      BASE_SHC,
      withHistory,
      "semi_arid_peninsular",
      { temperature: 27.5, humidity: 77, rainfall: 155 }
    );

    expect(ranked[0].isNitrogenFixer).toBe(true);
    expect(ranked.some((r) => r.cropId === "apple")).toBe(false);
    expect(ranked[0].reasons.some((r) => r.includes("Rotation bonus"))).toBe(true);
    expect(ranked[0].cautions.some((c) => c.includes("predates last harvest"))).toBe(true);
  });

  it("uses district micro-climate override for Bengaluru Urban", () => {
    const blr = getRegionalClimate({
      ...BASE_CONTEXT,
      state: "Karnataka",
      district: "Bengaluru Urban",
      season: "kharif",
    });
    expect(blr.climate.temperature).toBe(24);
  });

  it("changes crop rankings across cereal vs pulse vs oilseed vs vegetable previous crops", () => {
    const probs: Record<string, number> = {
      maize: 0.34,
      pigeonpeas: 0.34,
      cotton: 0.25,
      watermelon: 0.22,
    };

    const afterCereal = rankCropsWithAgronomy(
      probs,
      BASE_SHC,
      {
        ...BASE_CONTEXT,
        useFieldHistory: true,
        previousCrop: "cereal",
        harvestTiming: "1_to_3_months",
      },
      "semi_arid_peninsular",
      { temperature: 27.5, humidity: 77, rainfall: 155 }
    );

    const afterPulse = rankCropsWithAgronomy(
      probs,
      BASE_SHC,
      {
        ...BASE_CONTEXT,
        useFieldHistory: true,
        previousCrop: "pulse",
        harvestTiming: "over_3_months",
      },
      "semi_arid_peninsular",
      { temperature: 27.5, humidity: 77, rainfall: 155 }
    );

    const afterOilseed = rankCropsWithAgronomy(
      probs,
      BASE_SHC,
      {
        ...BASE_CONTEXT,
        useFieldHistory: true,
        previousCrop: "oilseed",
        harvestTiming: "1_to_3_months",
      },
      "semi_arid_peninsular",
      { temperature: 27.5, humidity: 77, rainfall: 155 }
    );

    expect(afterCereal[0].isNitrogenFixer).toBe(true);
    expect(afterPulse[0].isNitrogenFixer).toBe(false);
    expect(afterPulse[0].cropId).not.toBe(afterCereal[0].cropId);
    expect(afterOilseed[0].reasons.some((r) => r.includes("post-oilseed"))).toBe(true);
  });

  it("includes ICAR reference crops such as wheat/mustard/potato in Punjab Rabi", () => {
    const ranked = rankCropsWithAgronomy(
      { chickpea: 0.3, lentil: 0.35, rice: 0.05 },
      { ...BASE_SHC, ph: 7.3, n: 360, p: 20, k: 220 },
      {
        ...BASE_CONTEXT,
        state: "Punjab",
        district: "Ludhiana",
        season: "rabi",
        irrigation: "full",
      },
      "indo_gangetic",
      { temperature: 16.5, humidity: 63, rainfall: 34 }
    );

    const cropIds = ranked.map((r) => r.cropId);
    expect(cropIds.some((id) => ["wheat", "mustard", "potato", "peas"].includes(id))).toBe(true);
    expect(ranked.some((r) => r.source === "icar")).toBe(true);
  });

  it("rewards salt-tolerant barley when EC salinity is high", () => {
    const ranked = rankCropsWithAgronomy(
      { chickpea: 0.4, lentil: 0.35 },
      { ...BASE_SHC, ph: 8.1, ec: 2.6, n: 260, p: 15, k: 210 },
      {
        ...BASE_CONTEXT,
        state: "Rajasthan",
        district: "Jaipur",
        season: "rabi",
        irrigation: "limited",
      },
      "arid",
      { temperature: 18.5, humidity: 44, rainfall: 20 }
    );

    const barley = ranked.find((r) => r.cropId === "barley");
    expect(barley).toBeDefined();
    expect(barley?.reasons.some((r) => r.includes("moderately saline"))).toBe(true);
  });

  it("includes authentic Kannada script names for all 38 crops and in recommendations", () => {
    const entries = Object.entries(cropAgronomy);
    expect(entries).toHaveLength(38);

    for (const [, entry] of entries) {
      expect(entry.kannadaName).toBeTruthy();
      expect(entry.kannadaName).toMatch(/[\u0C80-\u0CFF]/);
      expect(entry.kannadaName).not.toMatch(/[A-Za-z]/);
    }

    const ranked = rankCropsWithAgronomy(
      { rice: 0.4, ragi: 0.35, pigeonpeas: 0.25 },
      BASE_SHC,
      {
        ...BASE_CONTEXT,
        state: "Karnataka",
        district: "Hassan",
        season: "kharif",
      },
      "semi_arid_peninsular",
      { temperature: 24, humidity: 78, rainfall: 140 }
    );

    for (const rec of ranked) {
      expect(rec.kannadaName).toBeTruthy();
      expect(rec.kannadaName).toMatch(/[\u0C80-\u0CFF]/);
    }
  });
});
