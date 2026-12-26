import { BRAND } from "../config/brand";
import type {
  ClimateVector,
  CropRecommendation,
  FieldContext,
  ParameterDiagnostic,
} from "../types/soil";

interface PrintReportProps {
  recommendations: CropRecommendation[];
  diagnostics: ParameterDiagnostic[];
  context: FieldContext;
  climate: ClimateVector;
  sourceName: string;
}

export function PrintReport({
  recommendations,
  diagnostics,
  context,
  climate,
  sourceName,
}: PrintReportProps) {
  const amendments = diagnostics.filter((d) => Boolean(d.remedy));

  return (
    <div className="print-only hidden p-4 text-xs text-gray-900">
      <div className="border-b border-gray-300 pb-3">
        <div className="flex items-baseline justify-between">
          <h1 className="text-lg font-bold">{BRAND.name} — Soil Health &amp; Crop Report</h1>
          <span className="font-mono text-[11px] text-gray-600">
            Generated {new Date().toLocaleDateString("en-IN")}
          </span>
        </div>
        <p className="mt-1 text-gray-700">
          Location: <strong>{context.district}, {context.state}</strong> | Season:{" "}
          <strong>{context.season.toUpperCase()}</strong> | Irrigation:{" "}
          <strong>{context.irrigation.toUpperCase()}</strong> | Climate:{" "}
          {climate.temperature}°C, {climate.humidity}% RH, {climate.rainfall} mm | Source:{" "}
          {sourceName}
        </p>
      </div>

      <h2 className="mt-4 text-sm font-bold uppercase tracking-wide">Top 5 Recommended Crops</h2>
      <div className="mt-2 space-y-2">
        {recommendations.map((crop, idx) => (
          <div key={crop.cropId} className="print-card rounded p-2.5">
            <div className="flex items-center justify-between font-semibold">
              <span>
                #{idx + 1} {crop.displayName} ({crop.kannadaName}) — {crop.fitTier} •{" "}
                {crop.source === "ml" ? "ML + ICAR" : "ICAR Fit"} • {crop.durationDays}
              </span>
              <span className="font-mono">{crop.finalScore}%</span>
            </div>
            <p className="mt-1 text-gray-700">
              {crop.reasons.join(" • ")}
              {crop.cautions.length > 0 ? ` | Caution: ${crop.cautions.join(" • ")}` : ""}
            </p>
          </div>
        ))}
      </div>

      <h2 className="mt-4 text-sm font-bold uppercase tracking-wide">
        12-Parameter Soil Test Summary
      </h2>
      <table className="mt-2 w-full border-collapse text-[11px]">
        <thead>
          <tr className="border-b border-gray-300 text-left">
            <th className="py-1">Parameter</th>
            <th className="py-1">Value</th>
            <th className="py-1">ICAR Ideal</th>
            <th className="py-1 text-right">Status</th>
          </tr>
        </thead>
        <tbody>
          {diagnostics.map((d) => (
            <tr key={d.key} className="border-b border-gray-200">
              <td className="py-1">{d.label}</td>
              <td className="py-1 font-mono">
                {d.value !== null ? `${d.value} ${d.unit}` : "—"}
              </td>
              <td className="py-1 font-mono">{d.idealRange}</td>
              <td className="py-1 text-right font-medium">{d.statusLabel}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {amendments.length > 0 && (
        <div className="mt-4">
          <h2 className="text-sm font-bold uppercase tracking-wide">Soil Remediation Notes</h2>
          <ul className="mt-1.5 list-disc space-y-1 pl-4">
            {amendments.map((a) => (
              <li key={a.key}>
                <strong>{a.label}:</strong> {a.remedy}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
