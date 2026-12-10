import { BookOpen, RotateCcw } from "lucide-react";
import { BRAND } from "../config/brand";

interface HeaderProps {
  onOpenMethodology: () => void;
  onReset: () => void;
  showReset: boolean;
}

export function Header({ onOpenMethodology, onReset, showReset }: HeaderProps) {
  return (
    <header className="no-print border-b border-[#E2DFD7] bg-[#FFFFFF]">
      <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div
            aria-hidden="true"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#24543B]/20 bg-[#24543B]/10 text-[#24543B]"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 18h16" />
              <path d="M6 21h12" />
              <path d="M12 18V8" />
              <path d="M12 11c0-4 3.5-6.5 7-6.5 0 4-2.5 6.5-7 6.5Z" />
              <path d="M12 14c0-3.2-2.8-5.2-5.5-5.2 0 3.2 2 5.2 5.5 5.2Z" />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-semibold tracking-tight text-[#16211D]">
                {BRAND.name}
              </span>
              <span className="rounded border border-[#E2DFD7] bg-[#F7F5F0] px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[#52605B]">
                SHC Advisor
              </span>
            </div>
            <p className="hidden text-xs text-[#52605B] sm:block">{BRAND.tagline}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenMethodology}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2DFD7] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-medium text-[#16211D] transition hover:bg-[#F7F5F0] cursor-pointer"
          >
            <BookOpen className="h-3.5 w-3.5 text-[#24543B]" />
            <span className="hidden sm:inline">Methodology &amp; Data</span>
            <span className="sm:hidden">How it works</span>
          </button>

          {showReset && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E2DFD7] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-medium text-[#52605B] transition hover:border-[#16211D]/30 hover:text-[#16211D] cursor-pointer"
              title="Start over"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">New Card</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
