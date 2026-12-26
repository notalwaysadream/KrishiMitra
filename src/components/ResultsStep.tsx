import { AlertTriangle, CheckCircle2, Droplets, FileDown, Printer, Sprout } from "lucide-react";
import type {
  ClimateVector,
  CropRecommendation,
  FieldContext,
  ParameterDiagnostic,
} from "../types/soil";

interface ResultsStepProps {
  recommendations: CropRecommendation[];
  diagnostics: ParameterDiagnostic[];
  context: FieldContext;
  climate: ClimateVector;
  sourceName: string;
  onEditInputs: () => void;
  onExportJson: () => void;
}

function tierBadgeClass(tier: CropRecommendation["fitTier"]): string {
  if (tier === "Strong Fit") return "border-[#24543B]/30 bg-[#24543B]/10 text-[#24543B]";
  if (tier === "Good Fit") return "border-[#16211D]/20 bg-[#F7F5F0] text-[#16211D]";
  return "border-[#B45309]/30 bg-[#B45309]/10 text-[#B45309]";
}

function statusPillClass(status: string): string {
  switch (status) {
    case "neutral":
    case "sufficient":
    case "medium":
      return "text-[#24543B] bg-[#24543B]/10";
    case "low":
    case "acidic":
    case "alkaline":
    case "high":
      return "text-[#B45309] bg-[#B45309]/10";
    case "deficient":
    case "saline":
      return "text-[#B9381F] bg-[#B9381F]/10";
    default:
      return "text-[#52605B] bg-[#F7F5F0]";
  }
}

export function ResultsStep({
  recommendations,
  diagnostics,
  context,
  climate,
  sourceName,
  onEditInputs,
  onExportJson,
}: ResultsStepProps) {
  const amendments = diagnostics.filter((d) => Boolean(d.remedy));
  const showStaleBanner =
    context.useFieldHistory && context.testTiming === "before_last_harvest";
  const showFreshStubbleBanner =
    context.useFieldHistory && context.harvestTiming === "under_1_month";

  return (
    <div className="space-y-6">
      {/* Context Summary Header */}
      <section className="no-print rounded-2xl border border-[#E2DFD7] bg-[#FFFFFF] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[#24543B]">
              Agronomic Advisory Report
            </p>
            <h1 className="mt-0.5 text-lg font-semibold text-[#16211D] sm:text-xl">
              {context.district}, {context.state} • {context.season.toUpperCase()}
            </h1>
            <p className="mt-0.5 font-mono text-xs text-[#52605B]">
              {context.irrigation.toUpperCase()} • {climate.temperature}°C • {climate.humidity}% RH •{" "}
              {climate.rainfall} mm • Source: {sourceName}
            </p>
            {context.useFieldHistory && (
              <p className="mt-1 inline-block rounded-md border border-[#24543B]/20 bg-[#24543B]/5 px-2 py-0.5 text-[11px] font-medium text-[#24543B]">
                Field History Active: Previous {context.previousCrop.replace("_", "/")} • Harvest{" "}
                {context.harvestTiming.replace(/_/g, " ")} • Tested{" "}
                {context.testTiming.replace(/_/g, " ")}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#24543B] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1D4430] cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2DFD7] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#16211D] hover:bg-[#F7F5F0] cursor-pointer"
            >
              <FileDown className="h-3.5 w-3.5" />
              Export JSON
            </button>
          </div>
        </div>

        {(showStaleBanner || showFreshStubbleBanner) && (
          <div className="mt-3 space-y-2 border-t border-[#E2DFD7] pt-3">
            {showStaleBanner && (
              <div className="flex items-start gap-2 rounded-lg border border-[#B45309]/30 bg-[#B45309]/10 px-3 py-2 text-xs text-[#854D0E]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  <strong>Stale Soil Test Flag:</strong> Because this Soil Health Card was tested
                  before the last harvest, a conservative Nitrogen drawdown adjustment was applied.
                  Re-test before heavy basal fertilizer spending.
                </span>
              </div>
            )}
            {showFreshStubbleBanner && (
              <div className="flex items-start gap-2 rounded-lg border border-[#B45309]/30 bg-[#B45309]/10 px-3 py-2 text-xs text-[#854D0E]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  <strong>Recent Harvest (&lt; 1 month):</strong> Fresh root/stubble residue can
                  temporarily tie up Nitrogen. Allow 2–3 weeks decomposition with compost, or prefer
                  nitrogen-fixing pulses.
                </span>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Top 5 Ranked Crops */}
      <section className="no-print space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-base font-semibold text-[#16211D]">
            Top 5 Recommended Crops
          </h2>
          <span className="text-xs text-[#52605B]">
            Ranked across 38 Indian crops
          </span>
        </div>

        {recommendations.map((crop, index) => {
          const isTop = index === 0;
          return (
            <article
              key={crop.cropId}
              className={`rounded-2xl border bg-[#FFFFFF] p-4 sm:p-5 ${
                isTop
                  ? "border-[#24543B]/40 border-l-4 border-l-[#24543B]"
                  : "border-[#E2DFD7]"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#52605B]">
                      #{index + 1}
                    </span>
                    <h3 className="text-base font-semibold text-[#16211D] sm:text-lg">
                      {crop.displayName}{" "}
                      <span className="font-medium">({crop.kannadaName})</span>
                    </h3>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${tierBadgeClass(
                        crop.fitTier
                      )}`}
                    >
                      {crop.fitTier}
                    </span>
                    <span className="rounded border border-[#E2DFD7] bg-[#F7F5F0] px-1.5 py-0.5 font-mono text-[10px] text-[#52605B]">
                      {crop.source === "ml" ? "ML + ICAR" : "ICAR Fit"}
                    </span>
                    {crop.isNitrogenFixer && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#24543B]/25 bg-[#24543B]/5 px-2 py-0.5 text-[11px] font-medium text-[#24543B]">
                        <Sprout className="h-3 w-3" />
                        N-Fixer
                      </span>
                    )}
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#52605B]">
                    <span>Duration: {crop.durationDays}</span>
                    <span className="inline-flex items-center gap-1">
                      <Droplets className="h-3 w-3" />
                      Water: {crop.waterDemand}
                    </span>
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <div className="font-mono text-xl font-bold text-[#24543B] tabular-nums">
                    {crop.finalScore}%
                  </div>
                  <div className="text-[11px] text-[#52605B]">Suitability</div>
                </div>
              </div>

              <div className="mt-3 space-y-1.5 text-xs">
                {crop.reasons.map((r, i) => (
                  <div key={i} className="flex items-start gap-1.5 text-[#16211D]">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#24543B]" />
                    <span>{r}</span>
                  </div>
                ))}
                {crop.cautions.map((c, i) => (
                  <div key={i} className="flex items-start gap-1.5 text-[#B45309]">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{c}</span>
                  </div>
                ))}
              </div>

              <p className="mt-3 border-t border-[#E2DFD7] pt-2.5 text-xs text-[#52605B]">
                <strong className="font-medium text-[#16211D]">Field Tip:</strong>{" "}
                {crop.agronomyNote}
              </p>
            </article>
          );
        })}
      </section>

      {/* 12-Parameter Soil Health Table */}
      <section className="no-print rounded-2xl border border-[#E2DFD7] bg-[#FFFFFF] p-4 sm:p-6">
        <h2 className="text-base font-semibold text-[#16211D]">
          12-Parameter Soil Health Breakdown (ICAR Benchmarks)
        </h2>
        <p className="mt-0.5 text-xs text-[#52605B]">
          Full diagnostic across chemical, macro, and micronutrient readings.
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2DFD7] text-[#52605B]">
                <th className="py-2 pr-3 font-medium">Parameter</th>
                <th className="py-2 px-3 font-medium">Reading</th>
                <th className="hidden py-2 px-3 font-medium sm:table-cell">Ideal Range</th>
                <th className="py-2 pl-3 text-right font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DFD7]/70">
              {diagnostics.map((d) => (
                <tr key={d.key}>
                  <td className="py-2.5 pr-3 font-medium text-[#16211D]">{d.label}</td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-[#16211D]">
                    {d.value !== null ? `${d.value} ${d.unit}` : "—"}
                  </td>
                  <td className="hidden py-2.5 px-3 font-mono text-[#52605B] sm:table-cell">
                    {d.idealRange}
                  </td>
                  <td className="py-2.5 pl-3 text-right">
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${statusPillClass(
                        d.status
                      )}`}
                    >
                      {d.statusLabel}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {amendments.length > 0 && (
          <div className="mt-5 rounded-xl border border-[#E2DFD7] bg-[#F7F5F0]/70 p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#16211D]">
              Priority Soil Corrections
            </h3>
            <ul className="mt-2.5 space-y-2 text-xs text-[#16211D]">
              {amendments.map((item) => (
                <li key={item.key} className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#B45309]" />
                  <span>
                    <strong>{item.label}:</strong> {item.remedy}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <div className="no-print flex justify-start">
        <button
          type="button"
          onClick={onEditInputs}
          className="rounded-xl border border-[#E2DFD7] bg-[#FFFFFF] px-4 py-2.5 text-sm font-medium text-[#16211D] hover:bg-[#F7F5F0] cursor-pointer"
        >
          ← Adjust Soil Values or Season
        </button>
      </div>
    </div>
  );
}
