interface StepIndicatorProps {
  currentStep: 1 | 2 | 3;
  onStepClick: (step: 1 | 2 | 3) => void;
  canAccessStep2: boolean;
  canAccessStep3: boolean;
}

const STEPS: Array<{ id: 1 | 2 | 3; label: string; short: string }> = [
  { id: 1, label: "1. Soil Report", short: "1. File" },
  { id: 2, label: "2. Verify & Context", short: "2. Context" },
  { id: 3, label: "3. Crop Report", short: "3. Report" },
];

export function StepIndicator({
  currentStep,
  onStepClick,
  canAccessStep2,
  canAccessStep3,
}: StepIndicatorProps) {
  return (
    <nav aria-label="Workflow steps" className="no-print mb-6">
      <ol className="grid grid-cols-3 gap-2 rounded-xl border border-[#E2DFD7] bg-[#FFFFFF] p-1.5">
        {STEPS.map((step) => {
          const isCurrent = currentStep === step.id;
          const isCompleted = currentStep > step.id;
          const isEnabled =
            step.id === 1 ||
            (step.id === 2 && canAccessStep2) ||
            (step.id === 3 && canAccessStep3);

          return (
            <li key={step.id}>
              <button
                type="button"
                disabled={!isEnabled}
                onClick={() => isEnabled && onStepClick(step.id)}
                className={`w-full rounded-lg px-2 py-2 text-center text-xs font-medium transition sm:text-sm ${
                  isCurrent
                    ? "bg-[#24543B] text-white shadow-xs"
                    : isCompleted
                      ? "bg-[#24543B]/10 text-[#24543B] hover:bg-[#24543B]/15 cursor-pointer"
                      : isEnabled
                        ? "text-[#16211D] hover:bg-[#F7F5F0] cursor-pointer"
                        : "text-[#52605B]/50 cursor-not-allowed"
                }`}
              >
                <span className="hidden sm:inline">{step.label}</span>
                <span className="sm:hidden">{step.short}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
