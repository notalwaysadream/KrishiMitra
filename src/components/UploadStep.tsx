import { useRef, useState } from "react";
import { Download, FileSpreadsheet, FileText, Lock, PenLine, Upload } from "lucide-react";
import { SAMPLE_SOIL_CARDS, type SampleCardPreset } from "../data/sample_cards";
import { parseCsvOrJsonText } from "../parsers/csvJsonParser";
import { parseShcPdfFile } from "../parsers/shcPdfParser";
import { createEmptyShcValues } from "../parsers/shcTextParser";
import type { ParsedShcResult } from "../types/soil";

interface UploadStepProps {
  onLoaded: (result: ParsedShcResult, preset?: SampleCardPreset) => void;
}

const SAMPLE_CSV_CONTENT = `State,District,pH,EC,OC,N,P,K,S,Zn,Fe,Cu,Mn,B
Punjab,Ludhiana,7.4,0.34,0.42,340,18.4,210,12.5,0.48,5.8,0.41,3.1,0.56
`;

export function UploadStep({ onLoaded }: UploadStepProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleFile(file: File) {
    setErrorMsg(null);
    setIsParsing(true);
    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith(".pdf") || file.type === "application/pdf") {
        const parsed = await parseShcPdfFile(file);
        onLoaded(parsed);
      } else if (
        lower.endsWith(".csv") ||
        lower.endsWith(".json") ||
        file.type.includes("csv") ||
        file.type.includes("json") ||
        file.type.startsWith("text/")
      ) {
        const text = await file.text();
        const parsed = parseCsvOrJsonText(text, file.name);
        onLoaded(parsed);
      } else {
        setErrorMsg(
          "Unsupported file format. Please upload a Soil Health Card PDF, CSV, or JSON file."
        );
      }
    } catch (err) {
      console.error("[UploadStep] File parse error:", err);
      const detail = err instanceof Error && err.message ? ` (${err.message})` : "";
      setErrorMsg(
        `Could not read "${file.name}"${detail}. If it is a password-protected or scanned PDF, enter values manually or try a sample card below.`
      );
    } finally {
      setIsParsing(false);
    }
  }

  function downloadSampleCsv() {
    const blob = new Blob([SAMPLE_CSV_CONTENT], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sample_soil_health_card.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleManualStart() {
    onLoaded({
      sourceName: "Manual Soil Lab Entry",
      sourceType: "manual",
      values: createEmptyShcValues(),
      matchedFields: [],
      warnings: [],
    });
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#E2DFD7] bg-[#FFFFFF] p-5 sm:p-7">
        <div className="mb-5">
          <h1 className="text-xl font-semibold tracking-tight text-[#16211D] sm:text-2xl">
            Upload your Indian Soil Health Card
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-[#52605B]">
            Upload the digital PDF downloaded from{" "}
            <span className="font-mono text-xs text-[#16211D]">soilhealth.dac.gov.in</span> (or a
            lab CSV/JSON export). We extract all 12 soil parameters and combine them with your
            district, season, and water access.
          </p>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file) void handleFile(file);
          }}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-10 text-center transition ${
            isDragging
              ? "border-[#24543B] bg-[#24543B]/5"
              : "border-[#D4CFC4] bg-[#F7F5F0]/60 hover:border-[#24543B]/60 hover:bg-[#F7F5F0]"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.csv,.json,application/pdf,text/csv,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFile(file);
              e.target.value = "";
            }}
          />

          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-[#E2DFD7] bg-[#FFFFFF] text-[#24543B]">
            <Upload className="h-5 w-5" />
          </div>

          <p className="text-sm font-medium text-[#16211D] sm:text-base">
            {isParsing ? "Reading soil report..." : "Tap to choose file or drag & drop here"}
          </p>
          <p className="mt-1 text-xs text-[#52605B]">
            Supports Digital PDF (.pdf), CSV (.csv), or JSON (.json)
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-[11px] text-[#52605B]">
            <span className="inline-flex items-center gap-1 rounded-full border border-[#E2DFD7] bg-[#FFFFFF] px-2.5 py-1">
              <FileText className="h-3 w-3 text-[#24543B]" />
              12 SHC Parameters
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#E2DFD7] bg-[#FFFFFF] px-2.5 py-1">
              <Lock className="h-3 w-3 text-[#24543B]" />
              Processed Locally on Device
            </span>
          </div>
        </div>

        {errorMsg && (
          <div className="mt-4 rounded-lg border border-[#B9381F]/30 bg-[#B9381F]/5 px-3.5 py-2.5 text-xs text-[#B9381F]">
            {errorMsg}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2DFD7] pt-4">
          <button
            type="button"
            onClick={handleManualStart}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#24543B] hover:underline cursor-pointer"
          >
            <PenLine className="h-3.5 w-3.5" />
            Have a paper card? Enter lab numbers manually
          </button>

          <button
            type="button"
            onClick={downloadSampleCsv}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#52605B] hover:text-[#16211D] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Download sample CSV template
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-[#E2DFD7] bg-[#FFFFFF] p-5 sm:p-6">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#16211D]">
              Quick Demo — Sample Indian Soil Health Cards
            </h2>
            <p className="text-xs text-[#52605B]">
              No report handy? Load a realistic regional test card in one tap.
            </p>
          </div>
          <FileSpreadsheet className="hidden h-4 w-4 text-[#52605B] sm:block" />
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {SAMPLE_SOIL_CARDS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onLoaded(preset.parsed, preset)}
              className="flex flex-col items-start rounded-xl border border-[#E2DFD7] bg-[#F7F5F0]/50 p-3.5 text-left transition hover:border-[#24543B] hover:bg-[#FFFFFF] cursor-pointer"
            >
              <span className="text-[11px] font-medium uppercase tracking-wide text-[#24543B]">
                {preset.regionLabel}
              </span>
              <span className="mt-1 text-sm font-semibold text-[#16211D]">{preset.title}</span>
              <span className="mt-1.5 font-mono text-[11px] leading-snug text-[#52605B]">
                {preset.summary}
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
