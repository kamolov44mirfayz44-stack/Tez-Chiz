import {
  Check,
  Eraser,
  Pen,
  RotateCcw,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { DrawTool } from "./DrawingCanvas.tsx";
import type { RoundRecord } from "../types.ts";

interface RoundHudProps {
  roundNumber: number;
  totalRounds: number;
  targetWord: string;
  timeLeft: number;
  records: RoundRecord[];
  tool: DrawTool;
  muted: boolean;
  isEmpty: boolean;
  isSubmitting: boolean;
  onToolChange: (tool: DrawTool) => void;
  onUndo: () => void;
  onClear: () => void;
  onToggleMute: () => void;
  onFinishEarly: () => void;
}

export function RoundHud({
  roundNumber,
  totalRounds,
  targetWord,
  timeLeft,
  records,
  tool,
  muted,
  isEmpty,
  isSubmitting,
  onToolChange,
  onUndo,
  onClear,
  onToggleMute,
  onFinishEarly,
}: RoundHudProps) {
  const isUrgent = timeLeft <= 3 && timeLeft > 0;
  const formattedTime = `00:${String(Math.max(0, timeLeft)).padStart(2, "0")}`;

  return (
    <header className="w-full shrink-0 bg-[#ffd11a] border-b-2 border-[#18181b]/15 px-3 py-2 md:px-5">
      <div className="w-full grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        {/* Left: Target word prompt + compact round progress */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-baseline gap-1.5 min-w-0">
            <span className="hidden sm:inline text-sm font-medium text-[#18181b]/70 whitespace-nowrap">
              Chizing:
            </span>
            <h1 className="font-display text-lg sm:text-xl md:text-2xl font-extrabold tracking-tight text-[#18181b] truncate">
              {targetWord}
            </h1>
          </div>

          <div
            className="hidden lg:flex items-center gap-1 shrink-0"
            aria-label={`${roundNumber} / ${totalRounds}-rasm`}
          >
            {Array.from({ length: totalRounds }).map((_, idx) => {
              const rec = records[idx];
              const isCurrent = idx === roundNumber - 1 && !rec;
              if (rec) {
                return (
                  <span
                    key={idx}
                    className={`w-5 h-5 rounded-md flex items-center justify-center ${
                      rec.matched
                        ? "bg-[#059669] text-white"
                        : "bg-[#dc2626] text-white"
                    }`}
                  >
                    {rec.matched ? (
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    ) : (
                      <X className="w-3.5 h-3.5 stroke-[3]" />
                    )}
                  </span>
                );
              }
              return (
                <span
                  key={idx}
                  className={`w-5 h-5 rounded-md flex items-center justify-center font-mono text-[11px] font-bold tabular-nums ${
                    isCurrent
                      ? "bg-[#18181b] text-[#ffd11a]"
                      : "bg-[#18181b]/10 text-[#18181b]/55"
                  }`}
                >
                  {idx + 1}
                </span>
              );
            })}
          </div>
        </div>

        {/* Center: Clean white timer box (Quick, Draw! style) */}
        <div
          className={`px-3.5 py-1 rounded-md font-mono text-lg md:text-xl font-bold tabular-nums leading-tight transition-colors ${
            isUrgent
              ? "bg-white text-[#dc2626] urgent-tick"
              : "bg-white text-[#18181b]"
          }`}
          aria-live="polite"
          aria-label={`Qolgan vaqt ${timeLeft} soniya`}
        >
          {formattedTime}
        </div>

        {/* Right: Minimal tactile tool buttons */}
        <div className="flex items-center justify-end gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onToolChange(tool === "pen" ? "eraser" : "pen")}
            title={tool === "pen" ? "O'chirg'ich" : "Qalam"}
            aria-label={tool === "pen" ? "O'chirg'ichga o'tish" : "Qalamga o'tish"}
            className={`w-9 h-9 rounded-lg border border-[#18181b]/20 flex items-center justify-center ink-btn cursor-pointer ${
              tool === "eraser"
                ? "bg-[#18181b] text-white"
                : "bg-[#e5e5e5]/90 text-[#18181b] hover:bg-white"
            }`}
          >
            {tool === "eraser" ? (
              <Pen className="w-4 h-4" />
            ) : (
              <Eraser className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onUndo}
            title="Orqaga"
            aria-label="Orqaga qaytarish"
            className="hidden sm:flex w-9 h-9 rounded-lg border border-[#18181b]/20 bg-[#e5e5e5]/90 text-[#18181b] hover:bg-white items-center justify-center ink-btn cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onClear}
            title="Tozalash"
            aria-label="Tozalash"
            className="w-9 h-9 rounded-lg border border-[#18181b]/20 bg-[#e5e5e5]/90 text-[#18181b] hover:bg-white flex items-center justify-center ink-btn cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            title={muted ? "Ovozni yoqish" : "Ovozni o'chirish"}
            aria-label={muted ? "Ovozni yoqish" : "Ovozni o'chirish"}
            className="hidden sm:flex w-9 h-9 rounded-lg border border-[#18181b]/20 bg-[#e5e5e5]/90 text-[#18181b] hover:bg-white items-center justify-center ink-btn cursor-pointer"
          >
            {muted ? (
              <VolumeX className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onFinishEarly}
            disabled={isSubmitting}
            title={isEmpty ? "Keyingi rasm" : "Tayyor"}
            aria-label={isEmpty ? "Keyingi rasm" : "Tayyor"}
            className="w-9 h-9 rounded-lg border border-[#18181b]/20 bg-[#e5e5e5]/90 text-[#18181b] hover:bg-white flex items-center justify-center ink-btn disabled:opacity-50 cursor-pointer"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
