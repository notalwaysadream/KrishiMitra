import { useMemo, useState } from "react";
import { AlertTriangle, ChevronDown, ChevronUp, Sprout } from "lucide-react";
import indiaClimate from "../data/india_climate.json";
import { evaluateSoilHealth } from "../engine/soilHealth";
import { getRegionalClimate } from "../engine/agronomy";
import type {
  FieldContext,
  HarvestTiming,
  IrrigationLevel,
  ParsedShcResult,
  PreviousCropCategory,
  Season,
  ShcParamKey,
  ShcValues,
  TestTiming,
} from "../types/soil";

interface ReviewContextStepProps {
  parsed: ParsedShcResult;
  values: ShcValues;
  context: FieldContext;
  isPredicting: boolean;
  predictionError: string | null;
  onValuesChange: (next: ShcValues) => void;
  onContextChange: (next: FieldContext) => void;
  onBack: () => void;
  onAnalyze: () => void;
}

const SEASONS: Array<{ id: Season; label: string; months: string }> = [
  { id: "kharif", label: "Kharif", months: "Jun – Oct" },
  { id: "rabi", label: "Rabi", months: "Oct – Mar" },
  { id: "zaid", label: "Zaid", months: "Mar – Jun" },
  { id: "perennial", label: "Whole Year", months: "Perennial" },
];

const IRRIGATION_OPTIONS: Array<{ id: IrrigationLevel; label: string; hint: string }> = [
  { id: "rainfed", label: "Rainfed Only", hint: "Depends on rainfall" },
  { id: "limited", label: "Limited", hint: "1–2 life-saving irrigations" },
  { id: "full", label: "Full Irrigation", hint: "Canal / borewell / drip" },
];

function statusBadgeStyle(status: string): string {
  switch (status) {
    case "neutral":
    case "sufficient":
    case "medium":
      return "border-[#24543B]/25 bg-[#24543B]/10 text-[#24543B]";
    case "low":
    case "acidic":
    case "alkaline":
    case "high":
      return "border-[#B45309]/30 bg-[#B45309]/10 text-[#B45309]";
    case "deficient":
    case "saline":
      return "border-[#B9381F]/30 bg-[#B9381F]/10 text-[#B9381F]";
    default:
      return "border-[#E2DFD7] bg-[#F7F5F0] text-[#52605B]";
  }
}

export function ReviewContextStep({
  parsed,
  values,
  context,
  isPredicting,
  predictionError,
  onValuesChange,
  onContextChange,
  onBack,
  onAnalyze,
}: ReviewContextStepProps) {
  const hasAnyMicro =
    values.s !== null ||
    values.zn !== null ||
    values.fe !== null ||
    values.cu !== null ||
    values.mn !== null ||
    values.b !== null;

  const [showMicro, setShowMicro] = useState(hasAnyMicro);
  const [showRawPreview, setShowRawPreview] = useState(false);

  const diagnostics = useMemo(() => evaluateSoilHealth(values), [values]);
  const stateNames = useMemo(() => Object.keys(indiaClimate).sort(), []);
  const districts = useMemo(() => {
    const entry = indiaClimate[context.state as keyof typeof indiaClimate];
    return entry?.districts ?? ["State Average"];
  }, [context.state]);

  const { climate } = useMemo(() => getRegionalClimate(context), [context]);

  const missingCore =
    values.n === null || values.p === null || values.k === null || values.ph === null;

  function updateField(key: ShcParamKey, raw: string) {
    const num = raw.trim() === "" ? null : Number.parseFloat(raw);
    onValuesChange({
      ...values,
      [key]: num !== null && Number.isFinite(num) ? num : null,
    });
  }

  function renderParamGroup(group: "chemical" | "macro" | "micro") {
    const items = diagnostics.filter((d) => d.group === group);
    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {items.map((item) => {
          const isMissing = item.value === null;
          return (
            <label
              key={item.key}
              className={`flex flex-col rounded-xl border p-3 transition ${
                isMissing && (group === "macro" || item.key === "ph")
                  ? "border-[#B45309]/50 bg-[#B45309]/[0.03]"
                  : "border-[#E2DFD7] bg-[#FFFFFF]"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-medium text-[#16211D]">{item.label}</span>
                <span
                  className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${statusBadgeStyle(
                    item.status
                  )}`}
                >
                  {item.statusLabel}
                </span>
              </div>

              <div className="mt-2 flex items-baseline gap-1.5">
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  placeholder="—"
                  value={item.value ?? ""}
                  onChange={(e) => updateField(item.key, e.target.value)}
                  className="w-full rounded-lg border border-[#E2DFD7] bg-[#F7F5F0]/60 px-2.5 py-1.5 font-mono text-sm font-medium text-[#16211D] tabular-nums focus:border-[#24543B] focus:bg-[#FFFFFF] focus:outline-none"
                />
                <span className="shrink-0 font-mono text-xs text-[#52605B]">{item.unit}</span>
              </div>

              <span className="mt-1.5 text-[11px] text-[#52605B]">
                Ideal: <span className="font-mono">{item.idealRange}</span>
              </span>
            </label>
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Parse Status Banner */}
      <div className="rounded-xl border border-[#E2DFD7] bg-[#FFFFFF] px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-semibold text-[#16211D]">Source:</span>{" "}
            <span className="font-mono text-[#52605B]">{parsed.sourceName}</span>
            {parsed.sampleId && (
              <span className="ml-2 rounded bg-[#F7F5F0] px-1.5 py-0.5 font-mono text-[11px] text-[#52605B]">
                ID: {parsed.sampleId}
              </span>
            )}
            {parsed.detectedDate && (
              <span className="ml-2 rounded bg-[#F7F5F0] px-1.5 py-0.5 font-mono text-[11px] text-[#52605B]">
                Tested: {parsed.detectedDate}
              </span>
            )}
          </div>
          {parsed.rawTextPreview && (
            <button
              type="button"
              onClick={() => setShowRawPreview((v) => !v)}
              className="text-xs font-medium text-[#24543B] hover:underline cursor-pointer"
            >
              {showRawPreview ? "Hide extracted text" : "View extracted PDF text"}
            </button>
          )}
        </div>

        {parsed.warnings.length > 0 && (
          <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-[#B45309]/30 bg-[#B45309]/10 px-3 py-2 text-[#854D0E]">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <div className="space-y-1">
              {parsed.warnings.map((w, idx) => (
                <p key={idx}>{w}</p>
              ))}
            </div>
          </div>
        )}

        {showRawPreview && parsed.rawTextPreview && (
          <pre className="mt-2.5 max-h-36 overflow-auto rounded-lg border border-[#E2DFD7] bg-[#F7F5F0] p-2.5 font-mono text-[11px] text-[#52605B]">
            {parsed.rawTextPreview}
          </pre>
        )}
      </div>

      {/* Section 1: 12 Soil Lab Parameters */}
      <section className="rounded-2xl border border-[#E2DFD7] bg-[#FFFFFF] p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#16211D]">
              1. Verify Soil Lab Values (12 SHC Parameters)
            </h2>
            <p className="text-xs text-[#52605B]">
              pH, N, P, K drive crop prediction; EC, OC &amp; micronutrients power soil health
              remediation.
            </p>
          </div>
        </div>

        <div className="space-y-5">
          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#52605B]">
              Chemical &amp; Organic Status
            </h3>
            {renderParamGroup("chemical")}
          </div>

          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#52605B]">
              Primary Macronutrients (Required for ML)
            </h3>
            {renderParamGroup("macro")}
          </div>

          <div className="border-t border-[#E2DFD7] pt-3">
            <button
              type="button"
              onClick={() => setShowMicro((v) => !v)}
              className="flex w-full items-center justify-between py-1 text-left text-xs font-semibold uppercase tracking-wider text-[#52605B] hover:text-[#16211D] cursor-pointer"
            >
              <span>Secondary &amp; Micronutrients (S, Zn, Fe, Cu, Mn, B)</span>
              {showMicro ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
            {showMicro && <div className="mt-3">{renderParamGroup("micro")}</div>}
          </div>
        </div>
      </section>

      {/* Section 2: Regional & Agronomic Context */}
      <section className="rounded-2xl border border-[#E2DFD7] bg-[#FFFFFF] p-4 sm:p-6">
        <h2 className="text-base font-semibold text-[#16211D]">
          2. Location, Season &amp; Water Access
        </h2>
        <p className="mt-0.5 text-xs text-[#52605B]">
          Used to estimate local seasonal climate and filter crops feasible for your farm.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#16211D]">State / UT</label>
            <select
              value={context.state}
              onChange={(e) => {
                const nextState = e.target.value;
                const nextDistricts =
                  indiaClimate[nextState as keyof typeof indiaClimate]?.districts ?? [
                    "State Average",
                  ];
                onContextChange({
                  ...context,
                  state: nextState,
                  district: nextDistricts[0],
                });
              }}
              className="w-full rounded-xl border border-[#E2DFD7] bg-[#F7F5F0]/60 px-3 py-2.5 text-sm text-[#16211D] focus:border-[#24543B] focus:bg-[#FFFFFF] focus:outline-none"
            >
              {stateNames.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#16211D]">District</label>
            <select
              value={context.district}
              onChange={(e) => onContextChange({ ...context, district: e.target.value })}
              className="w-full rounded-xl border border-[#E2DFD7] bg-[#F7F5F0]/60 px-3 py-2.5 text-sm text-[#16211D] focus:border-[#24543B] focus:bg-[#FFFFFF] focus:outline-none"
            >
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4">
          <span className="mb-2 block text-xs font-medium text-[#16211D]">Target Sowing Season</span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {SEASONS.map((s) => {
              const active = context.season === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onContextChange({ ...context, season: s.id })}
                  className={`rounded-xl border px-3 py-2 text-left transition cursor-pointer ${
                    active
                      ? "border-[#24543B] bg-[#24543B]/10 text-[#24543B]"
                      : "border-[#E2DFD7] bg-[#FFFFFF] text-[#16211D] hover:bg-[#F7F5F0]"
                  }`}
                >
                  <div className="text-xs font-semibold">{s.label}</div>
                  <div className="text-[11px] text-[#52605B]">{s.months}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4">
          <span className="mb-2 block text-xs font-medium text-[#16211D]">
            Water / Irrigation Availability
          </span>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {IRRIGATION_OPTIONS.map((opt) => {
              const active = context.irrigation === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onContextChange({ ...context, irrigation: opt.id })}
                  className={`rounded-xl border px-3 py-2 text-left transition cursor-pointer ${
                    active
                      ? "border-[#24543B] bg-[#24543B]/10 text-[#24543B]"
                      : "border-[#E2DFD7] bg-[#FFFFFF] text-[#16211D] hover:bg-[#F7F5F0]"
                  }`}
                >
                  <div className="text-xs font-semibold">{opt.label}</div>
                  <div className="text-[11px] text-[#52605B]">{opt.hint}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Regional Climate Strip */}
        <div className="mt-4 rounded-xl border border-[#E2DFD7] bg-[#F7F5F0]/70 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-[#16211D]">
              <span className="font-medium">Seasonal Climate Used:</span>{" "}
              <span className="font-mono tabular-nums text-[#52605B]">
                {climate.temperature}°C • {climate.humidity}% RH • {climate.rainfall} mm
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                onContextChange({
                  ...context,
                  useCustomWeather: !context.useCustomWeather,
                  customWeather: climate,
                })
              }
              className="text-xs font-medium text-[#24543B] hover:underline cursor-pointer"
            >
              {context.useCustomWeather ? "Use state norm" : "Override weather"}
            </button>
          </div>

          {context.useCustomWeather && (
            <div className="mt-3 grid grid-cols-3 gap-2">
              <label className="text-[11px] text-[#52605B]">
                Temp (°C)
                <input
                  type="number"
                  step="0.5"
                  value={context.customWeather.temperature}
                  onChange={(e) =>
                    onContextChange({
                      ...context,
                      customWeather: {
                        ...context.customWeather,
                        temperature: Number.parseFloat(e.target.value) || 0,
                      },
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-[#E2DFD7] bg-[#FFFFFF] px-2 py-1 font-mono text-xs text-[#16211D]"
                />
              </label>
              <label className="text-[11px] text-[#52605B]">
                Humidity (%)
                <input
                  type="number"
                  step="1"
                  value={context.customWeather.humidity}
                  onChange={(e) =>
                    onContextChange({
                      ...context,
                      customWeather: {
                        ...context.customWeather,
                        humidity: Number.parseFloat(e.target.value) || 0,
                      },
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-[#E2DFD7] bg-[#FFFFFF] px-2 py-1 font-mono text-xs text-[#16211D]"
                />
              </label>
              <label className="text-[11px] text-[#52605B]">
                Rainfall (mm)
                <input
                  type="number"
                  step="5"
                  value={context.customWeather.rainfall}
                  onChange={(e) =>
                    onContextChange({
                      ...context,
                      customWeather: {
                        ...context.customWeather,
                        rainfall: Number.parseFloat(e.target.value) || 0,
                      },
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-[#E2DFD7] bg-[#FFFFFF] px-2 py-1 font-mono text-xs text-[#16211D]"
                />
              </label>
            </div>
          )}
        </div>

        {/* Optional Field History Toggle */}
        <div className="mt-4 rounded-xl border border-[#E2DFD7] p-3.5">
          <label className="flex cursor-pointer items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-[#16211D]">
                Include Field History &amp; Harvest Timing (Optional)
              </div>
              <div className="text-[11px] text-[#52605B]">
                Accounts for crop rotation, fresh stubble decomposition, and stale soil tests.
              </div>
            </div>
            <input
              type="checkbox"
              checked={context.useFieldHistory}
              onChange={(e) =>
                onContextChange({ ...context, useFieldHistory: e.target.checked })
              }
              className="h-4 w-4 accent-[#24543B]"
            />
          </label>

          {context.useFieldHistory && (
            <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#E2DFD7] pt-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#16211D]">
                  Previous Crop Grown
                </label>
                <select
                  value={context.previousCrop}
                  onChange={(e) =>
                    onContextChange({
                      ...context,
                      previousCrop: e.target.value as PreviousCropCategory,
                    })
                  }
                  className="w-full rounded-lg border border-[#E2DFD7] bg-[#F7F5F0]/60 px-2.5 py-2 text-xs text-[#16211D]"
                >
                  <option value="none">Fallow / First sowing</option>
                  <option value="cereal">Cereal (Rice, Wheat, Maize)</option>
                  <option value="pulse">Pulse / Legume (Chickpea, Mungbean, Lentil)</option>
                  <option value="oilseed">Oilseed (Groundnut, Mustard, Soy)</option>
                  <option value="cash_fiber">Cotton / Sugarcane / Jute</option>
                  <option value="vegetable">Vegetables</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#16211D]">
                  Time Since Last Harvest
                </label>
                <select
                  value={context.harvestTiming}
                  onChange={(e) =>
                    onContextChange({
                      ...context,
                      harvestTiming: e.target.value as HarvestTiming,
                    })
                  }
                  className="w-full rounded-lg border border-[#E2DFD7] bg-[#F7F5F0]/60 px-2.5 py-2 text-xs text-[#16211D]"
                >
                  <option value="under_1_month">&lt; 1 month (Fresh stubble)</option>
                  <option value="1_to_3_months">1 – 3 months ago</option>
                  <option value="over_3_months">3+ months (Rested / Fallow)</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#16211D]">
                  Soil Tested When?
                </label>
                <select
                  value={context.testTiming}
                  onChange={(e) =>
                    onContextChange({
                      ...context,
                      testTiming: e.target.value as TestTiming,
                    })
                  }
                  className="w-full rounded-lg border border-[#E2DFD7] bg-[#F7F5F0]/60 px-2.5 py-2 text-xs text-[#16211D]"
                >
                  <option value="after_last_harvest">After last harvest (Current)</option>
                  <option value="before_last_harvest">Before last harvest (Older card)</option>
                  <option value="unknown">Not sure</option>
                </select>
              </div>
            </div>
          )}
        </div>
      </section>

      {predictionError && (
        <div className="rounded-xl border border-[#B9381F]/30 bg-[#B9381F]/5 px-4 py-3 text-xs text-[#B9381F]">
          {predictionError}
        </div>
      )}

      {/* Action Bar */}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={onBack}
          className="rounded-xl border border-[#E2DFD7] bg-[#FFFFFF] px-4 py-3 text-sm font-medium text-[#16211D] hover:bg-[#F7F5F0] cursor-pointer"
        >
          Back to Upload
        </button>

        <button
          type="button"
          disabled={isPredicting || missingCore}
          onClick={onAnalyze}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#24543B] px-6 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#1D4430] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          <Sprout className="h-4 w-4" />
          {isPredicting
            ? "Running ONNX Model..."
            : missingCore
              ? "Enter pH, N, P, K to Continue"
              : "Analyze & Recommend Crops"}
        </button>
      </div>
    </div>
  );
}
