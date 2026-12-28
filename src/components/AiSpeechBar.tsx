import { CheckCircle2, Loader2, TriangleAlert } from "lucide-react";

interface AiSpeechBarProps {
  phrase: string;
  history: string[];
  isThinking: boolean;
  matched: boolean;
  error: string | null;
  hasStartedDrawing: boolean;
}

export function AiSpeechBar({
  phrase,
  history,
  isThinking,
  matched,
  error,
  hasStartedDrawing,
}: AiSpeechBarProps) {
  const showIdleDots = !hasStartedDrawing && !error && !matched && !isThinking;

  return (
    <div
      className="pointer-events-none fixed bottom-4 left-0 right-0 z-20 flex flex-col items-center gap-1.5 px-4"
      aria-live="polite"
    >
      <div
        className={`relative max-w-xl px-5 py-2.5 rounded-xl flex items-center gap-2.5 shadow-sm transition-colors ${
          error
            ? "bg-[#fee2e2] text-[#991b1b] border border-[#dc2626]/30"
            : matched
              ? "bg-[#dcfce7] text-[#065f46] border border-[#059669]/40"
              : "bg-[#f4f4f5] text-[#18181b] border border-[#18181b]/10"
        }`}
      >
        {error ? (
          <TriangleAlert className="w-4 h-4 shrink-0" />
        ) : matched ? (
          <CheckCircle2 className="w-4 h-4 shrink-0 text-[#059669]" />
        ) : isThinking && !showIdleDots ? (
          <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin text-[#52525b]" />
        ) : null}

        <span className="text-sm md:text-base font-bold leading-snug text-center">
          {error ? error : showIdleDots ? "..." : phrase}
        </span>

        {/* Speech bubble pointer triangle */}
        <span
          aria-hidden="true"
          className={`absolute left-1/2 -bottom-2 -translate-x-1/2 w-3.5 h-3.5 rotate-45 ${
            error
              ? "bg-[#fee2e2] border-r border-b border-[#dc2626]/30"
              : matched
                ? "bg-[#dcfce7] border-r border-b border-[#059669]/40"
                : "bg-[#f4f4f5] border-r border-b border-[#18181b]/10"
          }`}
        />
      </div>

      {!error && history.length > 0 && (
        <p className="text-xs font-medium text-[#52525b] truncate max-w-md pt-0.5">
          {history.slice(-5).join(" · ")}
        </p>
      )}
    </div>
  );
}
