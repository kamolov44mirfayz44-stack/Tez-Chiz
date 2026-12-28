import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Pencil, X } from "lucide-react";
import { AiSpeechBar } from "./components/AiSpeechBar.tsx";
import { DoodleBackdrop } from "./components/DoodleBackdrop.tsx";
import {
  DrawingCanvas,
  type DrawingCanvasHandle,
  type DrawTool,
} from "./components/DrawingCanvas.tsx";
import { ResultsGallery } from "./components/ResultsGallery.tsx";
import { RoundHud } from "./components/RoundHud.tsx";
import { pickRandomWords } from "./data/words.ts";
import type {
  GamePhase,
  GuessResult,
  PlayerStats,
  RoundRecord,
  WordItem,
} from "./types.ts";
import {
  playClickSound,
  playFailSound,
  playPerfectFanfare,
  playStartSound,
  playSuccessSound,
  playTickSound,
} from "./utils/sound.ts";

const TOTAL_ROUNDS = 5;
const ROUND_SECONDS = 10;
const COUNTDOWN_TICK_MS = 1350;
const FEEDBACK_AUTO_MS = 1200;
const FINAL_CHECK_TIMEOUT_MS = 4500;
const LIVE_PROGRESS_THROTTLE_MS = 1200;
const STATS_STORAGE_KEY = "tez_chiz_stats_v1";

const DEFAULT_STATS: PlayerStats = {
  bestScore: 0,
  gamesPlayed: 0,
  perfectGames: 0,
};

function loadStats(): PlayerStats {
  try {
    const raw = window.localStorage.getItem(STATS_STORAGE_KEY);
    if (!raw) return DEFAULT_STATS;
    const parsed = JSON.parse(raw) as Partial<PlayerStats>;
    return {
      bestScore: typeof parsed.bestScore === "number" ? parsed.bestScore : 0,
      gamesPlayed: typeof parsed.gamesPlayed === "number" ? parsed.gamesPlayed : 0,
      perfectGames: typeof parsed.perfectGames === "number" ? parsed.perfectGames : 0,
    };
  } catch {
    return DEFAULT_STATS;
  }
}

function saveStats(stats: PlayerStats): void {
  try {
    window.localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage errors
  }
}

async function requestAiGuess(
  payload: {
    imageDataUrl: string;
    targetWord: string;
    targetHint: string;
    mode: "live" | "final";
    previousGuesses: string[];
  },
  signal?: AbortSignal
): Promise<GuessResult> {
  const response = await fetch("/api/guess", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });

  const data = (await response.json().catch(() => ({}))) as Partial<GuessResult> & {
    error?: string;
  };

  if (!response.ok) {
    throw new Error(
      data.error || "Sun'iy intellekt bilan bog'lanishda xatolik yuz berdi."
    );
  }

  return {
    matched: Boolean(data.matched),
    topGuess: typeof data.topGuess === "string" ? data.topGuess : "noma'lum shakl",
    alternatives: Array.isArray(data.alternatives) ? data.alternatives : [],
    phrase:
      typeof data.phrase === "string"
        ? data.phrase
        : "Men buni nimadirga o'xshatyapman...",
    confidence: typeof data.confidence === "number" ? data.confidence : 0,
  };
}

export default function App() {
  const [phase, setPhase] = useState<GamePhase>("TITLE_MENU");
  const [words, setWords] = useState<WordItem[]>(() => pickRandomWords(TOTAL_ROUNDS));
  const [roundIndex, setRoundIndex] = useState(0);
  const [records, setRecords] = useState<RoundRecord[]>([]);
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [tool, setTool] = useState<DrawTool>("pen");
  const [muted, setMuted] = useState(false);
  const [isEmpty, setIsEmpty] = useState(true);
  const [hasStartedDrawing, setHasStartedDrawing] = useState(false);
  const [stats, setStats] = useState<PlayerStats>(() => loadStats());

  const [aiPhrase, setAiPhrase] = useState("...");
  const [guessHistory, setGuessHistory] = useState<string[]>([]);
  const [isThinking, setIsThinking] = useState(false);
  const [liveMatched, setLiveMatched] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lastRecord, setLastRecord] = useState<RoundRecord | null>(null);

  const canvasRef = useRef<DrawingCanvasHandle | null>(null);
  const liveAbortRef = useRef<AbortController | null>(null);
  const debounceTimerRef = useRef<number | null>(null);
  const inFlightLiveRef = useRef(false);
  const pendingLiveRef = useRef(false);
  const lastLiveSentAtRef = useRef(0);
  const latestGuessRef = useRef<GuessResult | null>(null);
  const roundEndedRef = useRef(false);
  const roundStartMsRef = useRef(0);
  const guessHistoryRef = useRef<string[]>([]);
  const recordsRef = useRef<RoundRecord[]>([]);
  const timeLeftRef = useRef(ROUND_SECONDS);
  const mutedRef = useRef(false);
  const statsRef = useRef(stats);

  const currentWord = words[roundIndex] ?? words[0];

  useEffect(() => {
    guessHistoryRef.current = guessHistory;
  }, [guessHistory]);

  useEffect(() => {
    recordsRef.current = records;
  }, [records]);

  useEffect(() => {
    timeLeftRef.current = timeLeft;
  }, [timeLeft]);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    statsRef.current = stats;
  }, [stats]);

  const cancelLiveRequests = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (liveAbortRef.current) {
      liveAbortRef.current.abort();
      liveAbortRef.current = null;
    }
    inFlightLiveRef.current = false;
    pendingLiveRef.current = false;
  }, []);

  useEffect(() => {
    return () => cancelLiveRequests();
  }, [cancelLiveRequests]);

  const beginRoundDrawing = useCallback(() => {
    cancelLiveRequests();
    roundEndedRef.current = false;
    roundStartMsRef.current = Date.now();
    lastLiveSentAtRef.current = 0;
    latestGuessRef.current = null;
    setTimeLeft(ROUND_SECONDS);
    setTool("pen");
    setIsEmpty(true);
    setHasStartedDrawing(false);
    setAiPhrase("...");
    setGuessHistory([]);
    setLiveMatched(false);
    setApiError(null);
    setIsThinking(false);
    setIsSubmitting(false);
    playStartSound(mutedRef.current);
    setPhase("DRAWING");
  }, [cancelLiveRequests]);

  const advanceAfterFeedback = useCallback(() => {
    const currentRecords = recordsRef.current;
    if (roundIndex + 1 >= TOTAL_ROUNDS) {
      const correctCount = currentRecords.filter((r) => r.matched).length;
      const isPerfect = correctCount === TOTAL_ROUNDS;
      const nextStats: PlayerStats = {
        bestScore: Math.max(statsRef.current.bestScore, correctCount),
        gamesPlayed: statsRef.current.gamesPlayed + 1,
        perfectGames: statsRef.current.perfectGames + (isPerfect ? 1 : 0),
      };
      setStats(nextStats);
      saveStats(nextStats);
      if (isPerfect) {
        playPerfectFanfare(mutedRef.current);
      }
      setPhase("RESULTS");
    } else {
      setRoundIndex((prev) => prev + 1);
      setPhase("ROUND_PROMPT");
    }
  }, [roundIndex]);

  const completeRound = useCallback(
    async (presetResult?: {
      matched: boolean;
      topGuess: string;
      alternatives: string[];
      phrase: string;
      confidence: number;
      error?: string;
    }) => {
      if (roundEndedRef.current) return;
      roundEndedRef.current = true;
      cancelLiveRequests();
      setIsThinking(false);
      setIsSubmitting(true);

      const word = words[roundIndex];
      const hasInk = canvasRef.current?.hasInk() ?? false;
      const previewUrl = hasInk
        ? canvasRef.current?.exportImage(480, "image/png") ?? ""
        : "";
      const apiImageUrl = hasInk
        ? canvasRef.current?.exportImage(384, "image/png") ?? ""
        : "";
      const timeUsedSeconds = Math.max(
        1,
        Math.min(
          ROUND_SECONDS,
          Math.round((Date.now() - roundStartMsRef.current) / 1000) ||
            ROUND_SECONDS - timeLeftRef.current
        )
      );

      let finalRecord: RoundRecord;

      if (presetResult) {
        finalRecord = {
          roundNumber: roundIndex + 1,
          word,
          imageDataUrl: previewUrl,
          hasDrawing: hasInk,
          matched: presetResult.matched,
          topGuess: presetResult.topGuess,
          alternatives: presetResult.alternatives,
          phrase: presetResult.phrase,
          confidence: presetResult.confidence,
          timeUsedSeconds,
          error: presetResult.error,
        };
      } else if (!hasInk || !apiImageUrl) {
        finalRecord = {
          roundNumber: roundIndex + 1,
          word,
          imageDataUrl: "",
          hasDrawing: false,
          matched: false,
          topGuess: "bo'sh varaq",
          alternatives: [],
          phrase: `Vaqt tugadi. Vazifa: ${word.word}.`,
          confidence: 0,
          timeUsedSeconds: ROUND_SECONDS,
        };
      } else {
        const cachedLive = latestGuessRef.current;
        const finalAbort = new AbortController();
        const timeoutId = window.setTimeout(
          () => finalAbort.abort(),
          FINAL_CHECK_TIMEOUT_MS
        );
        setAiPhrase("Tekshiryapman...");

        try {
          const result = await requestAiGuess(
            {
              imageDataUrl: apiImageUrl,
              targetWord: word.word,
              targetHint: word.hint,
              mode: "final",
              previousGuesses: guessHistoryRef.current,
            },
            finalAbort.signal
          );
          finalRecord = {
            roundNumber: roundIndex + 1,
            word,
            imageDataUrl: previewUrl,
            hasDrawing: true,
            matched: result.matched,
            topGuess: result.topGuess,
            alternatives: result.alternatives,
            phrase: result.phrase,
            confidence: result.confidence,
            timeUsedSeconds,
          };
        } catch (err) {
          if (cachedLive) {
            finalRecord = {
              roundNumber: roundIndex + 1,
              word,
              imageDataUrl: previewUrl,
              hasDrawing: true,
              matched: cachedLive.matched,
              topGuess: cachedLive.topGuess,
              alternatives: cachedLive.alternatives,
              phrase: cachedLive.matched
                ? cachedLive.phrase
                : `Men buni ${cachedLive.topGuess}ga o'xshatdim.`,
              confidence: cachedLive.confidence,
              timeUsedSeconds,
            };
          } else {
            const isTimeout = err instanceof DOMException && err.name === "AbortError";
            const message = isTimeout
              ? `Vaqt tugadi — men buni ${word.word.toLowerCase()} deb aniq ayta olmadim.`
              : err instanceof Error
                ? err.message
                : "Rasmni tekshirishda xatolik yuz berdi.";
            finalRecord = {
              roundNumber: roundIndex + 1,
              word,
              imageDataUrl: previewUrl,
              hasDrawing: true,
              matched: false,
              topGuess: "aniqlanmadi",
              alternatives: [],
              phrase: message,
              confidence: 0,
              timeUsedSeconds,
              error: isTimeout ? undefined : message,
            };
          }
        } finally {
          window.clearTimeout(timeoutId);
        }
      }

      if (finalRecord.matched) {
        playSuccessSound(mutedRef.current);
      } else {
        playFailSound(mutedRef.current);
      }

      setRecords((prev) => [...prev, finalRecord]);
      setLastRecord(finalRecord);
      setIsSubmitting(false);
      setPhase("ROUND_FEEDBACK");
    },
    [cancelLiveRequests, roundIndex, words]
  );

  const runLiveGuess = useCallback(async () => {
    if (roundEndedRef.current) return;
    const handle = canvasRef.current;
    if (!handle || !handle.hasInk()) return;

    if (inFlightLiveRef.current) {
      pendingLiveRef.current = true;
      return;
    }

    const imageDataUrl = handle.exportImage(384, "image/png");
    if (!imageDataUrl) return;

    lastLiveSentAtRef.current = Date.now();
    const controller = new AbortController();
    liveAbortRef.current = controller;
    inFlightLiveRef.current = true;
    setIsThinking(true);
    setApiError(null);

    try {
      const result = await requestAiGuess(
        {
          imageDataUrl,
          targetWord: words[roundIndex].word,
          targetHint: words[roundIndex].hint,
          mode: "live",
          previousGuesses: guessHistoryRef.current,
        },
        controller.signal
      );

      if (roundEndedRef.current || controller.signal.aborted) {
        return;
      }

      latestGuessRef.current = result;
      setAiPhrase(result.phrase);
      if (result.topGuess) {
        setGuessHistory((prev) => {
          if (prev[prev.length - 1] === result.topGuess) return prev;
          return [...prev, result.topGuess];
        });
      }

      if (result.matched) {
        setLiveMatched(true);
        void completeRound({
          matched: true,
          topGuess: result.topGuess,
          alternatives: result.alternatives,
          phrase: result.phrase,
          confidence: result.confidence,
        });
      }
    } catch (err) {
      if (controller.signal.aborted || roundEndedRef.current) return;
      setApiError(
        err instanceof Error
          ? err.message
          : "AI taxmin qilishda xatolik yuz berdi."
      );
    } finally {
      if (liveAbortRef.current === controller) {
        liveAbortRef.current = null;
      }
      inFlightLiveRef.current = false;
      setIsThinking(false);

      if (pendingLiveRef.current && !roundEndedRef.current) {
        pendingLiveRef.current = false;
        debounceTimerRef.current = window.setTimeout(() => {
          void runLiveGuess();
        }, 250);
      }
    }
  }, [completeRound, roundIndex, words]);

  const handleStrokeProgress = useCallback(() => {
    if (roundEndedRef.current || phase !== "DRAWING") return;
    setHasStartedDrawing(true);
    const elapsed = Date.now() - lastLiveSentAtRef.current;
    if (elapsed >= LIVE_PROGRESS_THROTTLE_MS && !inFlightLiveRef.current) {
      void runLiveGuess();
    }
  }, [phase, runLiveGuess]);

  const handleStrokeComplete = useCallback(() => {
    if (roundEndedRef.current || phase !== "DRAWING") return;
    setHasStartedDrawing(true);
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      void runLiveGuess();
    }, 300);
  }, [phase, runLiveGuess]);

  // 10-count timer with a calm, unhurried pace
  useEffect(() => {
    if (phase !== "DRAWING" || isSubmitting) return;

    const timer = window.setInterval(() => {
      if (roundEndedRef.current) return;
      setTimeLeft((prev) => {
        const next = prev - 1;
        if (next <= 3 && next > 0) {
          playTickSound(mutedRef.current);
        }
        if (next <= 0) {
          window.clearInterval(timer);
          void completeRound();
          return 0;
        }
        return next;
      });
    }, COUNTDOWN_TICK_MS);

    return () => window.clearInterval(timer);
  }, [completeRound, isSubmitting, phase]);

  // Automatic transition after feedback screen -> next word prompt / results
  useEffect(() => {
    if (phase !== "ROUND_FEEDBACK") return;
    const t = window.setTimeout(() => {
      advanceAfterFeedback();
    }, FEEDBACK_AUTO_MS);
    return () => window.clearTimeout(t);
  }, [advanceAfterFeedback, phase]);

  const startNewGame = useCallback(() => {
    cancelLiveRequests();
    const excludeIds = words.map((w) => w.id);
    setWords(pickRandomWords(TOTAL_ROUNDS, excludeIds));
    setRoundIndex(0);
    setRecords([]);
    setLastRecord(null);
    setTimeLeft(ROUND_SECONDS);
    setTool("pen");
    setIsEmpty(true);
    setHasStartedDrawing(false);
    setApiError(null);
    setLiveMatched(false);
    setGuessHistory([]);
    setIsSubmitting(false);
    latestGuessRef.current = null;
    playClickSound(mutedRef.current);
    setPhase("ROUND_PROMPT");
  }, [cancelLiveRequests, words]);

  const handleGoHome = useCallback(() => {
    cancelLiveRequests();
    playClickSound(mutedRef.current);
    setPhase("TITLE_MENU");
  }, [cancelLiveRequests]);

  // Keyboard shortcuts for Enter/Space
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      if (phase === "ROUND_PROMPT") {
        e.preventDefault();
        beginRoundDrawing();
      } else if (phase === "ROUND_FEEDBACK") {
        e.preventDefault();
        advanceAfterFeedback();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [advanceAfterFeedback, beginRoundDrawing, phase]);

  // 1. Landing Screen ("Tez Chiz!" + "Kirish")
  if (phase === "TITLE_MENU") {
    return (
      <main className="relative min-h-full w-full sun-dots flex flex-col items-center justify-center px-6 py-12 overflow-hidden">
        <DoodleBackdrop />

        <div className="relative z-10 max-w-2xl w-full flex flex-col items-center text-center gap-6 pop-in">
          <div className="w-20 h-20 rounded-2xl border-3 border-[#18181b] bg-white ink-shadow flex items-center justify-center -rotate-6">
            <Pencil className="w-10 h-10 text-[#18181b] stroke-[2.5]" />
          </div>

          <h1 className="font-display text-6xl sm:text-7xl md:text-8xl font-extrabold tracking-tight text-[#18181b] leading-[0.95]">
            Tez Chiz!
          </h1>

          <p className="text-lg md:text-xl font-medium text-[#18181b]/85 max-w-lg leading-relaxed">
            5 ta so'zni 10 soniyadan rasm qilib chizing. Sun'iy intellekt chizayotganingizda nimaga o'xshashini jonli aytib boradi!
          </p>

          <button
            type="button"
            onClick={startNewGame}
            className="mt-2 inline-flex items-center justify-center gap-3 px-10 py-4 rounded-2xl border-2 border-[#18181b] bg-[#18181b] text-white font-display text-2xl font-bold tracking-tight whitespace-nowrap ink-btn ink-shadow-lg cursor-pointer"
          >
            Kirish
            <ArrowRight className="w-6 h-6 stroke-[2.75]" />
          </button>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm font-semibold text-[#18181b]/75 tabular-nums">
            <span>5 ta rasm</span>
            <span aria-hidden="true">·</span>
            <span>Har biriga 10 soniya</span>
            {stats.gamesPlayed > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>Eng yaxshi natija: {stats.bestScore} / 5</span>
              </>
            )}
          </div>
        </div>
      </main>
    );
  }

  // 2. Round Prompt Screen (Clean Quick, Draw! yellow screen with green OK button & auto-start)
  if (phase === "ROUND_PROMPT") {
    return (
      <main className="min-h-full w-full bg-[#ffd11a] flex flex-col items-center justify-between px-6 py-8">
        <p className="text-sm font-semibold text-[#18181b]/55 tabular-nums">
          {roundIndex + 1} / {TOTAL_ROUNDS}-rasm
        </p>

        <div className="flex flex-col items-center text-center gap-2 pop-in">
          <span className="text-base md:text-lg font-medium text-[#18181b]/85">
            Chizing
          </span>
          <h1 className="font-display text-5xl sm:text-6xl font-extrabold tracking-tight text-[#18181b] leading-tight">
            {currentWord.word}
          </h1>
          <span className="font-mono text-sm md:text-base font-medium text-[#18181b]/75">
            10 soniya ichida
          </span>

          <button
            type="button"
            onClick={beginRoundDrawing}
            className="mt-7 px-14 py-3 rounded-sm bg-[#16a34a] hover:bg-[#15803d] text-white font-display text-lg font-bold tracking-wide shadow-[0_4px_0_0_#14532d] active:translate-y-0.5 active:shadow-[0_2px_0_0_#14532d] transition-all cursor-pointer"
          >
            OK
          </button>
        </div>

        <p className="text-xs font-medium text-[#18181b]/55">
          Boshlash uchun OK tugmasini bosing
        </p>
      </main>
    );
  }

  // 3. Active Full-Bleed Drawing Canvas (Quick, Draw! style)
  if (phase === "DRAWING") {
    return (
      <div className="relative h-dvh w-full bg-white flex flex-col overflow-hidden">
        <RoundHud
          roundNumber={roundIndex + 1}
          totalRounds={TOTAL_ROUNDS}
          targetWord={currentWord.word}
          timeLeft={timeLeft}
          records={records}
          tool={tool}
          muted={muted}
          isEmpty={isEmpty}
          isSubmitting={isSubmitting}
          onToolChange={setTool}
          onUndo={() => canvasRef.current?.undo()}
          onClear={() => {
            canvasRef.current?.clear();
            latestGuessRef.current = null;
            setHasStartedDrawing(false);
            setAiPhrase("...");
            setApiError(null);
          }}
          onToggleMute={() => setMuted((m) => !m)}
          onFinishEarly={() => void completeRound()}
        />

        <main className="flex-1 min-h-0 w-full bg-white">
          <DrawingCanvas
            ref={canvasRef}
            tool={tool}
            disabled={isSubmitting || liveMatched}
            onStrokeProgress={handleStrokeProgress}
            onStrokeComplete={handleStrokeComplete}
            onEmptyChange={setIsEmpty}
          />
        </main>

        <AiSpeechBar
          phrase={aiPhrase}
          history={guessHistory}
          isThinking={isThinking || isSubmitting}
          matched={liveMatched}
          error={apiError}
          hasStartedDrawing={hasStartedDrawing}
        />
      </div>
    );
  }

  // 4. Snappy Auto-Advancing Between-Round Feedback Screen
  if (phase === "ROUND_FEEDBACK" && lastRecord) {
    const isLast = roundIndex + 1 >= TOTAL_ROUNDS;
    return (
      <main
        className={`min-h-full w-full flex flex-col items-center justify-center px-6 py-8 cursor-pointer ${
          lastRecord.matched ? "bg-[#dcfce7]" : "bg-[#ffd11a]"
        }`}
        onClick={advanceAfterFeedback}
      >
        <div className="w-full max-w-md flex flex-col items-center text-center gap-4 pop-in">
          <div
            className={`w-16 h-16 rounded-2xl border-2 border-[#18181b] flex items-center justify-center ink-shadow-sm ${
              lastRecord.matched
                ? "bg-[#059669] text-white"
                : "bg-[#dc2626] text-white"
            }`}
          >
            {lastRecord.matched ? (
              <Check className="w-9 h-9 stroke-[3]" />
            ) : (
              <X className="w-9 h-9 stroke-[3]" />
            )}
          </div>

          <h1 className="font-display text-4xl font-extrabold text-[#18181b]">
            {lastRecord.matched ? "To'g'ri!" : "Noto'g'ri"}
          </h1>

          <p className="text-lg font-bold text-[#18181b]/90">
            {lastRecord.phrase}
          </p>

          <p className="text-sm font-medium text-[#18181b]/65 tabular-nums">
            {lastRecord.word.word} ·{" "}
            {isLast ? "Natijalar ochilmoqda..." : "Keyingi rasmga o'tilmoqda..."}
          </p>
        </div>
      </main>
    );
  }

  // 5. Final 5-Drawing Verdict Gallery
  return (
    <ResultsGallery
      records={records}
      stats={stats}
      onPlayAgain={startNewGame}
      onGoHome={handleGoHome}
    />
  );
}
