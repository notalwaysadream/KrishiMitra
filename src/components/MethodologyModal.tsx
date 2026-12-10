import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { BRAND } from "../config/brand";
import { loadModelMetadataOnly } from "../engine/modelMeta";
import type { ModelMetadata } from "../types/soil";

interface MethodologyModalProps {
  open: boolean;
  onClose: () => void;
}

export function MethodologyModal({ open, onClose }: MethodologyModalProps) {
  const [meta, setMeta] = useState<ModelMetadata | null>(null);

  useEffect(() => {
    if (!open || meta) return;
    loadModelMetadataOnly()
      .then(setMeta)
      .catch(() => setMeta(null));
  }, [open, meta]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="How KrishiMitra Works"
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-[#16211D]/45 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-t-2xl border border-[#E2DFD7] bg-[#FFFFFF] p-5 sm:rounded-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E2DFD7] pb-3">
          <div>
            <h2 className="text-base font-semibold text-[#16211D]">
              How {BRAND.name} Works
            </h2>
            <p className="text-xs text-[#52605B]">
              On-device ML + ICAR Agronomy • Zero server storage
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#52605B] hover:bg-[#F7F5F0] hover:text-[#16211D] cursor-pointer"
            aria-label="Close methodology modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-xs leading-relaxed text-[#16211D]">
          <div>
            <h3 className="font-semibold text-[#24543B]">1. Digital Soil Health Card Parsing</h3>
            <p className="mt-1 text-[#52605B]">
              Uploaded PDFs, CSVs, and JSON files are read locally in browser memory using{" "}
              <span className="font-mono text-[#16211D]">pdfjs-dist</span> with coordinate-based
              table-row reconstruction across all 12 official Indian SHC parameters (pH, EC, OC, N,
              P, K, S, Zn, Fe, Cu, Mn, B).
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-[#24543B]">
              2. SHC <span className="font-mono">kg/ha</span> Calibration
            </h3>
            <p className="mt-1 text-[#52605B]">
              Indian Soil Health Cards measure N, P, K in{" "}
              <span className="font-mono text-[#16211D]">kg/ha</span> (e.g., N Low &lt; 280, Medium
              280–560, High &gt; 560). Before scoring,{" "}
              <span className="font-mono text-[#16211D]">unitCalibrator.ts</span> maps official
              ICAR Low/Medium/High fertility bands smoothly into the model&apos;s feature space.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-[#24543B]">
              3. Hybrid ML &amp; ICAR Agronomy Engine (38 Crops)
            </h3>
            <ul className="mt-1 list-disc space-y-1 pl-4 text-[#52605B]">
              <li>
                <strong>On-Device ML Model:</strong> An offline-trained{" "}
                <span className="font-mono text-[#16211D]">RandomForestClassifier</span> exported to
                ONNX (<span className="font-mono text-[#16211D]">onnxruntime-web</span>) evaluates
                calibrated N, P, K, pH alongside regional seasonal temperature, humidity, and
                rainfall directly in your browser.
              </li>
              <li>
                <strong>ICAR Agronomic Tolerance Layer:</strong> Combines ML probabilities with
                ICAR soil and climate tolerance envelopes across{" "}
                <strong>38 Indian crops</strong> (cereals, pulses, oilseeds, millets, vegetables,
                cash crops, and orchards).
              </li>
              <li>
                <strong>Context &amp; Rotation Rules:</strong> Adjusts suitability for sowing season
                (Kharif/Rabi/Zaid/Perennial), irrigation availability, regional zone fit,
                salinity/Sulphur balance, previous-crop rotation, and Soil Health Card test timing.
              </li>
            </ul>
          </div>

          {meta && (
            <div className="rounded-xl border border-[#E2DFD7] bg-[#F7F5F0] p-3.5">
              <div className="font-semibold text-[#16211D]">Model Artifact Metrics</div>
              <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-[11px]">
                <div>
                  <span className="text-[#52605B]">5-Fold CV Acc:</span>{" "}
                  <strong>{(meta.metrics.cvAccuracy * 100).toFixed(2)}%</strong>
                </div>
                <div>
                  <span className="text-[#52605B]">CV Top-3 Acc:</span>{" "}
                  <strong>{(meta.metrics.cvTop3Accuracy * 100).toFixed(2)}%</strong>
                </div>
                <div>
                  <span className="text-[#52605B]">Holdout F1:</span>{" "}
                  <strong>{(meta.metrics.holdoutMacroF1 * 100).toFixed(2)}%</strong>
                </div>
                <div>
                  <span className="text-[#52605B]">ONNX Size:</span>{" "}
                  <strong>{meta.onnxSizeKb} KB</strong>
                </div>
              </div>
              <div className="mt-2 text-[11px] text-[#52605B]">
                Coverage: 38 Indian crops • Client-side ONNX Runtime WebAssembly inference.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
