import { useMemo, useState } from "react";
import { Header } from "./components/Header";
import { MethodologyModal } from "./components/MethodologyModal";
import { PrintReport } from "./components/PrintReport";
import { ResultsStep } from "./components/ResultsStep";
import { ReviewContextStep } from "./components/ReviewContextStep";
import { StepIndicator } from "./components/StepIndicator";
import { UploadStep } from "./components/UploadStep";
import indiaClimate from "./data/india_climate.json";
import type { SampleCardPreset } from "./data/sample_cards";
import { getRegionalClimate, rankCropsWithAgronomy } from "./engine/agronomy";
import { evaluateSoilHealth } from "./engine/soilHealth";
import { buildModelFeatureVector } from "./engine/unitCalibrator";
import { createEmptyShcValues } from "./parsers/shcTextParser";
import type {
  CropRecommendation,
  FieldContext,
  ParsedShcResult,
  Season,
  ShcValues,
} from "./types/soil";

function detectCurrentIndianSeason(): Season {
  const month = new Date().getMonth() + 1;
  if (month >= 6 && month <= 9) return "kharif";
  if (month >= 10 || month <= 2) return "rabi";
  return "zaid";
}

function createInitialContext(): FieldContext {
  return {
    state: "Maharashtra",
    district: "Nagpur",
    season: detectCurrentIndianSeason(),
    irrigation: "limited",
    useCustomWeather: false,
    customWeather: { temperature: 27.5, humidity: 70, rainfall: 140 },
    useFieldHistory: false,
    previousCrop: "none",
    harvestTiming: "1_to_3_months",
    testTiming: "after_last_harvest",
  };
}

export default function App() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [parsed, setParsed] = useState<ParsedShcResult | null>(null);
  const [values, setValues] = useState<ShcValues>(createEmptyShcValues());
  const [context, setContext] = useState<FieldContext>(createInitialContext);
  const [recommendations, setRecommendations] = useState<CropRecommendation[] | null>(null);
  const [resultsStale, setResultsStale] = useState(false);
  const [isPredicting, setIsPredicting] = useState(false);
  const [predictionError, setPredictionError] = useState<string | null>(null);
  const [showMethodology, setShowMethodology] = useState(false);

  const diagnostics = useMemo(() => evaluateSoilHealth(values), [values]);
  const { climate, zone } = useMemo(() => getRegionalClimate(context), [context]);

  function handleValuesChange(next: ShcValues) {
    setValues(next);
    if (recommendations) setResultsStale(true);
  }

  function handleContextChange(next: FieldContext) {
    setContext(next);
    if (recommendations) setResultsStale(true);
  }

  function handleStepClick(targetStep: 1 | 2 | 3) {
    if (targetStep === 3 && resultsStale && !isPredicting) {
      void handleAnalyze();
      return;
    }
    setStep(targetStep);
  }

  function handleFileLoaded(result: ParsedShcResult, preset?: SampleCardPreset) {
    setParsed(result);
    setValues(result.values);
    setRecommendations(null);
    setResultsStale(false);
    setPredictionError(null);

    const nextContext = createInitialContext();
    if (result.detectedState && result.detectedState in indiaClimate) {
      nextContext.state = result.detectedState;
      const validDistricts =
        indiaClimate[result.detectedState as keyof typeof indiaClimate].districts;
      nextContext.district =
        result.detectedDistrict && validDistricts.includes(result.detectedDistrict)
          ? result.detectedDistrict
          : validDistricts[0];
    }
    if (preset) {
      nextContext.season = preset.recommendedSeason;
      nextContext.irrigation = preset.recommendedIrrigation;
    }
    setContext(nextContext);
    setStep(2);
  }

  async function handleAnalyze() {
    setIsPredicting(true);
    setPredictionError(null);

    try {
      const { loadModelAssets, predictCropProbabilities } = await import(
        "./engine/onnxPredictor"
      );
      const { metadata } = await loadModelAssets();

      const testTimingFactor =
        context.useFieldHistory && context.testTiming === "before_last_harvest" ? 0.85 : 1.0;

      const { features } = buildModelFeatureVector(values, climate, metadata, testTimingFactor);
      const { probabilities } = await predictCropProbabilities(features);
      const ranked = rankCropsWithAgronomy(probabilities, values, context, zone, climate);

      setRecommendations(ranked);
      setResultsStale(false);
      setStep(3);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      console.error(err);
      setPredictionError(
        "Failed to initialize on-device ONNX model. Check browser WebAssembly support and reload."
      );
    } finally {
      setIsPredicting(false);
    }
  }

  function handleExportJson() {
    if (!recommendations) return;
    const payload = {
      generatedAt: new Date().toISOString(),
      source: parsed?.sourceName ?? "Manual",
      context,
      climate,
      soilValues: values,
      diagnostics,
      recommendations,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `krishimitra_report_${context.district.toLowerCase().replace(/\s+/g, "_")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleReset() {
    setStep(1);
    setParsed(null);
    setValues(createEmptyShcValues());
    setRecommendations(null);
    setResultsStale(false);
    setPredictionError(null);
  }

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#16211D]">
      <Header
        onOpenMethodology={() => setShowMethodology(true)}
        onReset={handleReset}
        showReset={step > 1}
      />

      <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
        <StepIndicator
          currentStep={step}
          onStepClick={handleStepClick}
          canAccessStep2={parsed !== null}
          canAccessStep3={recommendations !== null}
        />

        {step === 1 && <UploadStep onLoaded={handleFileLoaded} />}

        {step === 2 && parsed && (
          <ReviewContextStep
            parsed={parsed}
            values={values}
            context={context}
            isPredicting={isPredicting}
            predictionError={predictionError}
            onValuesChange={handleValuesChange}
            onContextChange={handleContextChange}
            onBack={() => setStep(1)}
            onAnalyze={() => void handleAnalyze()}
          />
        )}

        {step === 3 && recommendations && (
          <>
            <ResultsStep
              recommendations={recommendations}
              diagnostics={diagnostics}
              context={context}
              climate={climate}
              sourceName={parsed?.sourceName ?? "Manual Entry"}
              onEditInputs={() => setStep(2)}
              onExportJson={handleExportJson}
            />
            <PrintReport
              recommendations={recommendations}
              diagnostics={diagnostics}
              context={context}
              climate={climate}
              sourceName={parsed?.sourceName ?? "Manual Entry"}
            />
          </>
        )}
      </main>

      <MethodologyModal open={showMethodology} onClose={() => setShowMethodology(false)} />
    </div>
  );
}
