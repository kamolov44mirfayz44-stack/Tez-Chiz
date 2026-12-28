import { useState } from "react";
import { Check, Home, RotateCcw, X } from "lucide-react";
import type { PlayerStats, RoundRecord } from "../types.ts";

interface ResultsGalleryProps {
  records: RoundRecord[];
  stats: PlayerStats;
  onPlayAgain: () => void;
  onGoHome: () => void;
}

export function ResultsGallery({
  records,
  stats,
  onPlayAgain,
  onGoHome,
}: ResultsGalleryProps) {
  const [selected, setSelected] = useState<RoundRecord | null>(null);

  const correctCount = records.filter((r) => r.matched).length;
  const wrongCount = records.length - correctCount;
  const isAllCorrect = wrongCount === 0 && records.length === 5;

  return (
    <div className="min-h-full w-full sun-dots px-4 py-8 md:px-8 md:py-10 overflow-y-auto">
      <div className="max-w-5xl mx-auto flex flex-col gap-6 pop-in">
        {/* Overall Verdict Banner — explicitly implements "1 notogri topsa notogri desin" */}
        <section
          className={`rounded-2xl border-2 border-[#18181b] p-6 md:p-8 ink-shadow flex flex-col md:flex-row md:items-center justify-between gap-5 ${
            isAllCorrect ? "bg-[#dcfce7]" : "bg-white"
          }`}
        >
          <div className="flex items-start gap-4">
            <div
              className={`w-14 h-14 rounded-2xl border-2 border-[#18181b] flex items-center justify-center shrink-0 ${
                isAllCorrect ? "bg-[#059669] text-white" : "bg-[#dc2626] text-white"
              }`}
            >
              {isAllCorrect ? (
                <Check className="w-8 h-8 stroke-[3]" />
              ) : (
                <X className="w-8 h-8 stroke-[3]" />
              )}
            </div>
            <div>
              <p className="text-sm font-semibold text-[#52525b] tabular-nums">
                Yakuniy natija · {correctCount} / {records.length} to'g'ri
                {wrongCount > 0 ? ` · ${wrongCount} ta noto'g'ri` : ""}
              </p>
              <h1 className="font-display text-3xl md:text-4xl font-extrabold tracking-tight text-[#18181b] mt-1">
                {isAllCorrect
                  ? "Hammasi to'g'ri!"
                  : "Noto'g'ri topilgan rasm bor"}
              </h1>
              <p className="text-base text-[#18181b]/80 mt-1.5 max-w-xl">
                {isAllCorrect
                  ? "Ajoyib! AI chizgan 5 ta rasmingizning barchasini to'g'ri tanidi."
                  : `5 ta rasmdan ${wrongCount} tasi noto'g'ri bo'lgani uchun natija noto'g'ri deb baholandi. Rasmlarni bosib batafsil ko'rishingiz mumkin.`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onPlayAgain}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl border-2 border-[#18181b] bg-[#18181b] text-white font-bold text-base whitespace-nowrap ink-btn ink-shadow-sm cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Yana o'ynash
            </button>
            <button
              type="button"
              onClick={onGoHome}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border-2 border-[#18181b] bg-[#ffd11a] text-[#18181b] font-bold text-base whitespace-nowrap ink-btn ink-shadow-sm cursor-pointer"
            >
              <Home className="w-4 h-4" />
              Bosh sahifa
            </button>
          </div>
        </section>

        {/* Quiet inline stats row */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-sm font-semibold text-[#18181b]/80 tabular-nums">
          <span>
            Eng yaxshi natija: {stats.bestScore} / 5 · O'ynalgan o'yinlar:{" "}
            {stats.gamesPlayed} · 5/5 yutuqlar: {stats.perfectGames}
          </span>
          <span>5 ta rasmdan har birini ko'rish uchun ustiga bosing</span>
        </div>

        {/* 5-sketch results grid */}
        <section
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4"
          aria-label="5 ta chizilgan rasm natijalari"
        >
          {records.map((record) => (
            <button
              key={record.roundNumber}
              type="button"
              onClick={() => setSelected(record)}
              className="group text-left bg-white rounded-2xl border-2 border-[#18181b] p-3 ink-shadow ink-btn flex flex-col gap-3 cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display font-bold text-base text-[#18181b] truncate">
                  {record.roundNumber}. {record.word.word}
                </span>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-bold shrink-0 ${
                    record.matched ? "text-[#059669]" : "text-[#dc2626]"
                  }`}
                >
                  {record.matched ? (
                    <>
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                      To'g'ri
                    </>
                  ) : (
                    <>
                      <X className="w-3.5 h-3.5 stroke-[3]" />
                      Noto'g'ri
                    </>
                  )}
                </span>
              </div>

              <div className="aspect-4/3 w-full rounded-xl border-2 border-[#18181b]/15 bg-white overflow-hidden flex items-center justify-center">
                {record.hasDrawing && record.imageDataUrl ? (
                  <img
                    src={record.imageDataUrl}
                    alt={`${record.word.word} chizilgan rasmi`}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <span className="text-xs font-medium text-[#52525b] px-2 text-center">
                    Hech narsa chizilmadi
                  </span>
                )}
              </div>

              <p className="text-xs text-[#52525b] leading-snug line-clamp-2">
                {record.error
                  ? record.error
                  : record.matched
                    ? `AI buni ${record.word.word.toLowerCase()} deb topdi`
                    : record.hasDrawing
                      ? `AI: ${record.topGuess}ga o'xshatdi`
                      : "Vaqt tugadi, rasm bo'sh"}
              </p>
            </button>
          ))}
        </section>
      </div>

      {/* Detail Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 bg-[#18181b]/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${selected.word.word} tafsilotlari`}
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-2xl border-2 border-[#18181b] p-6 ink-shadow-lg pop-in flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#52525b] tabular-nums">
                  {selected.roundNumber}-rasm · {selected.timeUsedSeconds} soniyada
                </p>
                <h2 className="font-display text-2xl font-extrabold text-[#18181b]">
                  {selected.word.word}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Yopish"
                className="w-10 h-10 rounded-xl border-2 border-[#18181b] bg-[#ffd11a] flex items-center justify-center ink-btn cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="aspect-4/3 w-full rounded-xl border-2 border-[#18181b] bg-white overflow-hidden flex items-center justify-center">
              {selected.hasDrawing && selected.imageDataUrl ? (
                <img
                  src={selected.imageDataUrl}
                  alt={`${selected.word.word} rasmi`}
                  className="w-full h-full object-contain"
                />
              ) : (
                <span className="text-sm font-medium text-[#52525b]">
                  Rasm chizilmagan
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 font-bold text-base">
              {selected.matched ? (
                <span className="inline-flex items-center gap-1.5 text-[#059669]">
                  <Check className="w-5 h-5 stroke-[3]" />
                  To'g'ri topildi
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[#dc2626]">
                  <X className="w-5 h-5 stroke-[3]" />
                  Noto'g'ri
                </span>
              )}
              <span className="text-[#52525b] font-normal">·</span>
              <span className="text-sm font-medium text-[#52525b]">
                AI eng ko'p o'xshatgani: {selected.topGuess}
              </span>
            </div>

            <p className="text-sm text-[#18181b] leading-relaxed">
              {selected.error || selected.phrase}
            </p>

            {selected.alternatives.length > 0 && !selected.error && (
              <p className="text-xs text-[#52525b]">
                Boshqa o'xshash taxminlar: {selected.alternatives.join(" · ")}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
