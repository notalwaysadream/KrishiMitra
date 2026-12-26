export type ShcParamKey =
  | "ph"
  | "ec"
  | "oc"
  | "n"
  | "p"
  | "k"
  | "s"
  | "zn"
  | "fe"
  | "cu"
  | "mn"
  | "b";

export type ShcValues = Record<ShcParamKey, number | null>;

export type Season = "kharif" | "rabi" | "zaid" | "perennial";

export type IrrigationLevel = "rainfed" | "limited" | "full";

export type PreviousCropCategory =
  | "none"
  | "cereal"
  | "pulse"
  | "oilseed"
  | "cash_fiber"
  | "vegetable";

export type HarvestTiming =
  | "under_1_month"
  | "1_to_3_months"
  | "over_3_months";

export type TestTiming =
  | "after_last_harvest"
  | "before_last_harvest"
  | "unknown";

export interface ClimateVector {
  temperature: number;
  humidity: number;
  rainfall: number;
}

export interface FieldContext {
  state: string;
  district: string;
  season: Season;
  irrigation: IrrigationLevel;
  useCustomWeather: boolean;
  customWeather: ClimateVector;
  useFieldHistory: boolean;
  previousCrop: PreviousCropCategory;
  harvestTiming: HarvestTiming;
  testTiming: TestTiming;
}

export interface ParsedShcResult {
  sourceName: string;
  sourceType: "pdf" | "csv" | "json" | "sample" | "manual";
  values: ShcValues;
  matchedFields: ShcParamKey[];
  detectedState?: string;
  detectedDistrict?: string;
  detectedDate?: string;
  sampleId?: string;
  warnings: string[];
  rawTextPreview?: string;
}

export type NutrientStatus =
  | "low"
  | "medium"
  | "high"
  | "deficient"
  | "sufficient"
  | "acidic"
  | "neutral"
  | "alkaline"
  | "saline"
  | "missing";

export interface ParameterDiagnostic {
  key: ShcParamKey;
  label: string;
  unit: string;
  group: "chemical" | "macro" | "micro";
  value: number | null;
  status: NutrientStatus;
  statusLabel: string;
  idealRange: string;
  remedy?: string;
}

export interface CropRecommendation {
  cropId: string;
  displayName: string;
  kannadaName: string;
  source: "ml" | "icar";
  mlProbability: number;
  finalScore: number;
  fitTier: "Strong Fit" | "Good Fit" | "Conditional";
  durationDays: string;
  waterDemand: "low" | "moderate" | "high";
  isNitrogenFixer: boolean;
  reasons: string[];
  cautions: string[];
  agronomyNote: string;
}

export interface ModelMetadata {
  modelName: string;
  trainedAt: string;
  datasetSource: string;
  datasetRows: number;
  cropCount: number;
  classes: string[];
  featureOrder: string[];
  unitMode: "index" | "shc_kg_ha";
  shcCalibrationAnchors: {
    N: CalibrationAnchor;
    P: CalibrationAnchor;
    K: CalibrationAnchor;
  };
  metrics: {
    cvAccuracy: number;
    cvTop3Accuracy: number;
    holdoutAccuracy: number;
    holdoutMacroF1: number;
    holdoutTop3Accuracy: number;
  };
  onnxSizeKb: number;
}

export interface CalibrationAnchor {
  shcLowMax: number;
  shcMedMax: number;
  shcCap: number;
  modelMin: number;
  modelLowMax: number;
  modelMedMax: number;
  modelMax: number;
}
