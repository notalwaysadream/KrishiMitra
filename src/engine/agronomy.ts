import cropAgronomy from "../data/crop_agronomy.json";
import indiaClimate from "../data/india_climate.json";
import type {
  ClimateVector,
  CropRecommendation,
  FieldContext,
  ShcValues,
} from "../types/soil";

type RangeTuple = [number, number, number, number]; // [optMin, optMax, tolLow, tolHigh]

interface IcarProfile {
  ph: RangeTuple;
  n: RangeTuple;
  p: RangeTuple;
  k: RangeTuple;
  temp: RangeTuple;
  humidity: RangeTuple;
  rainfall: RangeTuple;
}

interface CropEntry {
  displayName: string;
  kannadaName: string;
  source: "ml" | "icar";
  seasons: string[];
  waterDemand: "low" | "moderate" | "high";
  family: string;
  isNitrogenFixer: boolean;
  durationDays: string;
  regions: string;
  minRainfallMm: number;
  note: string;
  icarProfile?: IcarProfile;
}

type StateKey = keyof typeof indiaClimate;

export function getRegionalClimate(context: FieldContext): {
  climate: ClimateVector;
  zone: string;
} {
  const stateEntry = indiaClimate[context.state as StateKey] ?? indiaClimate["Maharashtra"];
  const overrides = (
    stateEntry as {
      districtOverrides?: Record<string, Record<string, ClimateVector>>;
    }
  ).districtOverrides;
  const districtClimate = overrides?.[context.district]?.[context.season];
  const baseClimate =
    districtClimate ?? stateEntry.climate[context.season] ?? stateEntry.climate.kharif;
  return {
    climate: context.useCustomWeather ? context.customWeather : baseClimate,
    zone: stateEntry.zone,
  };
}

function scoreFeatureTolerance(value: number, [optMin, optMax, tolLow, tolHigh]: RangeTuple): number {
  if (value >= optMin && value <= optMax) return 1.0;
  if (value < optMin) {
    if (value <= tolLow) return 0.1;
    const t = (value - tolLow) / Math.max(0.001, optMin - tolLow);
    return 0.1 + 0.9 * t;
  }
  if (value >= tolHigh) return 0.1;
  const t = (tolHigh - value) / Math.max(0.001, tolHigh - optMax);
  return 0.1 + 0.9 * t;
}

function computeIcarSuitability(
  profile: IcarProfile,
  shc: ShcValues,
  climate: ClimateVector,
  nitrogenFactor: number
): number {
  const ph = shc.ph ?? 7.0;
  const n = (shc.n ?? 280) * nitrogenFactor;
  const p = shc.p ?? 15;
  const k = shc.k ?? 180;

  const soilScore =
    0.34 * scoreFeatureTolerance(ph, profile.ph) +
    0.26 * scoreFeatureTolerance(n, profile.n) +
    0.2 * scoreFeatureTolerance(p, profile.p) +
    0.2 * scoreFeatureTolerance(k, profile.k);

  const climateScore =
    0.45 * scoreFeatureTolerance(climate.temperature, profile.temp) +
    0.35 * scoreFeatureTolerance(climate.rainfall, profile.rainfall) +
    0.2 * scoreFeatureTolerance(climate.humidity, profile.humidity);

  // Geometric blend keeps severe climate OR soil mismatches low
  return Math.sqrt(soilScore * climateScore);
}

export function rankCropsWithAgronomy(
  mlProbabilities: Record<string, number>,
  shc: ShcValues,
  context: FieldContext,
  zone: string,
  climate: ClimateVector
): CropRecommendation[] {
  const results: CropRecommendation[] = [];
  const nitrogenFactor =
    context.useFieldHistory && context.testTiming === "before_last_harvest" ? 0.85 : 1.0;

  for (const [cropId, rawEntry] of Object.entries(cropAgronomy)) {
    const info = rawEntry as CropEntry;
    const isIcar = info.source === "icar";

    let rawProb = mlProbabilities[cropId] ?? 0;
    let baseAffinity = 0;

    if (isIcar && info.icarProfile) {
      rawProb = computeIcarSuitability(info.icarProfile, shc, climate, nitrogenFactor);
      // Scale ICAR [0..1] tolerance fit alongside multi-class ML probabilities
      baseAffinity = 0.04 + 0.42 * Math.pow(rawProb, 1.5);
    } else {
      baseAffinity = Math.pow(Math.max(0, rawProb), 0.5) + 0.04;
    }

    let multiplier = 1.0;
    const reasons: string[] = [];
    const cautions: string[] = [];

    if (isIcar) {
      if (rawProb >= 0.72) {
        reasons.push(
          `Strong ICAR soil-climate fit (${Math.round(rawProb * 100)}% tolerance match)`
        );
      } else if (rawProb >= 0.48) {
        reasons.push(
          `Compatible ICAR NPK, pH, and climate band (${Math.round(rawProb * 100)}% match)`
        );
      }
    } else {
      if (rawProb >= 0.15) {
        reasons.push(
          `Strong soil-climate match from ML model (${Math.round(rawProb * 100)}% base affinity)`
        );
      } else if (rawProb >= 0.04) {
        reasons.push(
          `Compatible soil NPK, pH, and climate pattern (${Math.round(rawProb * 100)}% base affinity)`
        );
      }
    }

    // 1. Season compatibility
    const isPerennial = info.seasons.includes("perennial");
    if (info.seasons.includes(context.season)) {
      multiplier *= 1.25;
      reasons.push(`Fits ${context.season.toUpperCase()} sowing window (${info.durationDays})`);
    } else if (isPerennial) {
      multiplier *= 0.18;
      cautions.push("Multi-year perennial crop rather than a single-season sowing");
    } else {
      multiplier *= 0.08;
      cautions.push(
        `Typically not sown in ${context.season.toUpperCase()} (prefers ${info.seasons
          .join(" / ")
          .toUpperCase()})`
      );
    }

    // 2. Irrigation & Water Demand
    if (context.irrigation === "rainfed") {
      if (info.waterDemand === "high" && climate.rainfall < Math.max(170, info.minRainfallMm)) {
        multiplier *= 0.35;
        cautions.push("High water demand — risky under rainfed conditions in this rainfall band");
      } else if (climate.rainfall < info.minRainfallMm) {
        multiplier *= 0.72;
        cautions.push(
          `Seasonal rainfall (${climate.rainfall} mm) is below crop target (${info.minRainfallMm} mm)`
        );
      } else if (info.waterDemand === "low") {
        multiplier *= 1.22;
        reasons.push("Low water demand — well suited to rainfed / moisture-conserving farming");
      }
    } else if (context.irrigation === "limited") {
      if (info.waterDemand === "high" && climate.rainfall < 140) {
        multiplier *= 0.65;
        cautions.push("Needs supplemental irrigation during dry spells");
      } else if (info.waterDemand !== "high") {
        multiplier *= 1.08;
      }
    } else if (context.irrigation === "full") {
      if (info.waterDemand === "high") {
        multiplier *= 1.12;
        reasons.push("Assured irrigation supports moisture-intensive growth");
      }
    }

    // 3. Regional Plausibility
    if (info.regions === "himalayan" && zone !== "himalayan") {
      continue;
    } else if (
      info.regions === "non_coastal_cool" &&
      zone === "coastal_tropical" &&
      climate.temperature > 23.5
    ) {
      multiplier *= 0.25;
      cautions.push("Cool-winter crop; coastal tropical heat limits grain/tuber filling");
    } else if (
      info.regions === "coastal_tropical" &&
      zone !== "coastal_tropical" &&
      zone !== "western_ghats_hills" &&
      zone !== "eastern_delta"
    ) {
      multiplier *= 0.22;
      cautions.push("Commercial yield usually restricted to humid coastal/tropical zones");
    } else if (
      info.regions === "western_ghats_hills" &&
      zone !== "western_ghats_hills" &&
      zone !== "himalayan" &&
      zone !== "coastal_tropical"
    ) {
      multiplier *= 0.2;
      cautions.push("Requires shaded humid hill conditions");
    } else if (info.regions === "eastern_delta" && zone !== "eastern_delta") {
      multiplier *= 0.2;
      cautions.push("Best adapted to humid eastern alluvial deltas (WB, Assam, Bihar, Odisha)");
    }

    // 4. Salinity (EC) & Sulphur (S) Edge Checks from full 12-param SHC
    if (shc.ec !== null && shc.ec >= 2.0) {
      if (info.family === "pulse") {
        multiplier *= 0.65;
        cautions.push(`Elevated soil salinity (EC ${shc.ec} dS/m) can suppress pulse germination`);
      } else if (cropId === "barley" || cropId === "cotton" || cropId === "mustard") {
        multiplier *= 1.18;
        reasons.push("Tolerates moderately saline soils better than sensitive cereals/pulses");
      }
    }

    if (
      shc.s !== null &&
      shc.s < 10 &&
      (info.family === "oilseed" || cropId === "onion")
    ) {
      cautions.push(`Sulphur is deficient (${shc.s} ppm) — apply SSP or gypsum for oil/bulb yield`);
    }

    // 5. Optional Field History (Rotation + Time Since Last Harvest)
    if (context.useFieldHistory) {
      if (context.previousCrop === "cereal") {
        if (info.isNitrogenFixer) {
          multiplier *= 1.48;
          reasons.push("Rotation bonus: nitrogen-fixing crop restores N depleted by previous cereal");
        } else if (info.family === "cereal") {
          multiplier *= 0.7;
          cautions.push("Cereal-after-cereal depletes Nitrogen and encourages shared grass weeds");
        } else if (info.family === "oilseed" || info.family === "vegetable" || info.family === "cash_fiber" || info.family === "cucurbit") {
          multiplier *= 1.18;
          reasons.push("Good break crop after cereal harvest");
        }
      } else if (context.previousCrop === "cash_fiber") {
        if (info.isNitrogenFixer) {
          multiplier *= 1.48;
          reasons.push("Rotation bonus: pulse/legume rebuilds soil nitrogen after heavy cash/fiber crop");
        } else if (info.family === "cash_fiber") {
          multiplier *= 0.52;
          cautions.push("Avoid back-to-back fiber/cash monocropping to break soil pest cycles");
        } else if (info.family === "cereal" || info.family === "oilseed") {
          multiplier *= 1.2;
          reasons.push("Breaks cotton/sugarcane pest and nutrient exhaustion cycle");
        }
      } else if (context.previousCrop === "pulse") {
        if (info.family === "cereal" || info.family === "cash_fiber" || info.family === "vegetable") {
          multiplier *= 1.42;
          reasons.push("Benefits from residual nitrogen fixed by previous pulse crop");
        } else if (info.isNitrogenFixer) {
          multiplier *= 0.62;
          cautions.push("Legume-after-legume increases root-rot and wilt disease pressure");
        }
      } else if (context.previousCrop === "oilseed") {
        if (info.family === "cereal" || info.family === "cash_fiber") {
          multiplier *= 1.32;
          reasons.push("Strong post-oilseed rotation utilizing residual phosphorus & looser tilth");
        } else if (info.family === "oilseed") {
          multiplier *= 0.65;
          cautions.push("Avoid oilseed-after-oilseed to limit Sclerotinia / leaf spot carryover");
        }
      } else if (context.previousCrop === "vegetable") {
        if (info.family === "cereal" || info.isNitrogenFixer) {
          multiplier *= 1.32;
          reasons.push("Breaks vegetable soil-borne disease and root-knot nematode cycles");
        } else if (info.family === "vegetable" || info.family === "cucurbit") {
          multiplier *= 0.58;
          cautions.push("Avoid continuous vegetable/cucurbit cropping to reduce wilt & nematode buildup");
        }
      }

      if (context.harvestTiming === "under_1_month") {
        if (
          info.durationDays.includes("60") ||
          info.durationDays.includes("75") ||
          info.durationDays.includes("80") ||
          info.isNitrogenFixer
        ) {
          multiplier *= 1.22;
          reasons.push("Quick establishment fits tight (< 1 month) post-harvest turnaround");
        } else if (info.family === "cereal") {
          multiplier *= 0.78;
          cautions.push(
            "Fresh harvest (< 1 month): allow 2–3 wks for stubble decomposition or add starter N"
          );
        }
      } else if (context.harvestTiming === "over_3_months") {
        if (info.waterDemand !== "high") {
          multiplier *= 1.1;
          reasons.push("3+ months fallow aids organic mineralization and topsoil moisture recovery");
        }
      }

      if (context.testTiming === "before_last_harvest") {
        if (info.isNitrogenFixer) {
          multiplier *= 1.12;
        }
        cautions.push(
          "Soil test predates last harvest — actual available N may be lower than printed"
        );
      }
    }

    const rawComposite = baseAffinity * multiplier;
    results.push({
      cropId,
      displayName: info.displayName,
      kannadaName: info.kannadaName,
      source: info.source,
      mlProbability: rawProb,
      finalScore: rawComposite,
      fitTier: "Good Fit",
      durationDays: info.durationDays,
      waterDemand: info.waterDemand,
      isNitrogenFixer: info.isNitrogenFixer,
      reasons,
      cautions,
      agronomyNote: info.note,
    });
  }

  results.sort((a, b) => b.finalScore - a.finalScore);

  const topScore = results[0]?.finalScore || 1;
  return results.slice(0, 5).map((item) => {
    const cautionPenalty = Math.min(18, item.cautions.length * 6);
    const relative = Math.round((item.finalScore / topScore) * 94);
    const pct = Math.min(97, Math.max(28, relative - cautionPenalty));
    const fitTier: CropRecommendation["fitTier"] =
      pct >= 75 && item.cautions.length <= 1
        ? "Strong Fit"
        : pct >= 52
          ? "Good Fit"
          : "Conditional";

    return {
      ...item,
      finalScore: pct,
      fitTier,
    };
  });
}
