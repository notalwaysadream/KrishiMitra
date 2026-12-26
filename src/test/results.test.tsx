import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PrintReport } from "../components/PrintReport";
import { ResultsStep } from "../components/ResultsStep";
import type { CropRecommendation, FieldContext, ParameterDiagnostic } from "../types/soil";

const CONTEXT: FieldContext = {
  state: "Karnataka",
  district: "Hassan",
  season: "rabi",
  irrigation: "limited",
  useCustomWeather: false,
  customWeather: { temperature: 23, humidity: 68, rainfall: 45 },
  useFieldHistory: false,
  previousCrop: "none",
  harvestTiming: "1_to_3_months",
  testTiming: "after_last_harvest",
};

const DIAGNOSTICS: ParameterDiagnostic[] = [
  {
    key: "ph",
    label: "Soil pH",
    unit: "pH",
    group: "chemical",
    value: 5.8,
    status: "acidic",
    statusLabel: "Acidic",
    idealRange: "6.5 - 7.5",
  },
];

const RECOMMENDATIONS: CropRecommendation[] = [
  {
    cropId: "ragi",
    displayName: "Finger Millet",
    kannadaName: "ರಾಗಿ",
    source: "icar",
    mlProbability: 0.88,
    finalScore: 92,
    fitTier: "Strong Fit",
    durationDays: "100–120 days",
    waterDemand: "low",
    isNitrogenFixer: false,
    reasons: ["Fits RABI sowing window (100–120 days)"],
    cautions: [],
    agronomyNote: "Thrives even in slightly acidic Red Loam soils.",
  },
  {
    cropId: "rice",
    displayName: "Paddy / Rice",
    kannadaName: "ಭತ್ತ",
    source: "ml",
    mlProbability: 0.41,
    finalScore: 76,
    fitTier: "Strong Fit",
    durationDays: "110–145 days",
    waterDemand: "high",
    isNitrogenFixer: false,
    reasons: ["Strong soil-climate match from ML model"],
    cautions: [],
    agronomyNote: "Thrives in standing water or assured irrigation.",
  },
];

describe("ResultsStep & PrintReport Kannada names", () => {
  it("displays English crop names alongside Kannada script names in brackets in ResultsStep", () => {
    render(
      <ResultsStep
        recommendations={RECOMMENDATIONS}
        diagnostics={DIAGNOSTICS}
        context={CONTEXT}
        climate={CONTEXT.customWeather}
        sourceName="Sample SHC — Hassan, Karnataka"
        onEditInputs={vi.fn()}
        onExportJson={vi.fn()}
      />
    );

    const headings = screen.getAllByRole("heading", { level: 3 });
    expect(headings[0]).toHaveTextContent("Finger Millet (ರಾಗಿ)");
    expect(headings[1]).toHaveTextContent("Paddy / Rice (ಭತ್ತ)");
  });

  it("displays English crop names alongside Kannada script names in brackets in PrintReport", () => {
    render(
      <PrintReport
        recommendations={RECOMMENDATIONS}
        diagnostics={DIAGNOSTICS}
        context={CONTEXT}
        climate={CONTEXT.customWeather}
        sourceName="Sample SHC — Hassan, Karnataka"
      />
    );

    expect(screen.getByText(/#1 Finger Millet \(ರಾಗಿ\)/)).toBeInTheDocument();
    expect(screen.getByText(/#2 Paddy \/ Rice \(ಭತ್ತ\)/)).toBeInTheDocument();
  });
});
