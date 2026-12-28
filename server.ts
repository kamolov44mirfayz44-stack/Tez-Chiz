import "dotenv/config";
import express from "express";
import type { Request, Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

interface GuessRequestBody {
  imageDataUrl?: unknown;
  targetWord?: unknown;
  targetHint?: unknown;
  mode?: unknown;
  previousGuesses?: unknown;
}

interface GuessResponsePayload {
  matched: boolean;
  topGuess: string;
  alternatives: string[];
  phrase: string;
  confidence: number;
}

const GUESS_SCHEMA = {
  type: "object",
  properties: {
    matched: {
      type: "boolean",
      description:
        "True if the hand-drawn sketch clearly or reasonably resembles the target object.",
    },
    topGuess: {
      type: "string",
      description:
        "Short lowercase Uzbek noun of what the sketch looks like most right now (1-2 words max).",
    },
    alternatives: {
      type: "array",
      items: { type: "string" },
      description: "Up to 3 other short lowercase Uzbek nouns the sketch resembles.",
    },
    phrase: {
      type: "string",
      description:
        "Short lively Uzbek reaction sentence spoken by the AI observer.",
    },
    confidence: {
      type: "number",
      description: "Confidence from 0 to 100 that the sketch is the target word.",
    },
  },
  required: ["matched", "topGuess", "alternatives", "phrase", "confidence"],
};

function parseDataUrl(dataUrl: string): { mimeType: string; data: string } | null {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
    dataUrl.trim()
  );
  if (!match) {
    return null;
  }
  const mimeType = match[1];
  const data = match[2];
  if (data.length < 100 || data.length > 4_000_000) {
    return null;
  }
  return { mimeType, data };
}

function normalizeUzbek(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[‘’`ʻʼ]/g, "'")
    .replace(/\s+/g, " ");
}

function formatUzbekDative(rawWord: string): string {
  const word = rawWord.trim().toLowerCase();
  if (!word) return "nimadirga";
  const lastChar = word[word.length - 1];
  if (lastChar === "k") {
    return `${word}ka`;
  }
  if (lastChar === "q") {
    return `${word}qa`;
  }
  return `${word}ga`;
}

function sanitizeGuessPayload(
  raw: unknown,
  targetWord: string,
  mode: "live" | "final"
): GuessResponsePayload {
  const obj = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
  const topGuess =
    typeof obj.topGuess === "string" && obj.topGuess.trim()
      ? obj.topGuess.trim().toLowerCase().slice(0, 40)
      : "noma'lum shakl";
  const alternatives = Array.isArray(obj.alternatives)
    ? obj.alternatives
        .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
        .map((item) => item.trim().toLowerCase().slice(0, 32))
        .slice(0, 3)
    : [];
  const confidenceRaw = typeof obj.confidence === "number" ? obj.confidence : 0;
  const confidence = Math.max(0, Math.min(100, Math.round(confidenceRaw)));

  const targetNorm = normalizeUzbek(targetWord);
  const topNorm = normalizeUzbek(topGuess);
  const altNorms = alternatives.map(normalizeUzbek);
  const topTokens = topNorm.split(/[\s,.\-!?;:()]+/).filter(Boolean);

  const exactWordHit =
    topNorm === targetNorm ||
    topTokens.includes(targetNorm) ||
    (mode === "final" && altNorms.some((a) => a === targetNorm) && confidence >= 50);

  // Enforce strict consistency: if AI itself guessed the exact target word, it's matched=true
  let matched = Boolean(obj.matched) || exactWordHit;
  if (matched && topNorm !== targetNorm && confidence < 45 && !exactWordHit) {
    matched = false;
  }

  // Always keep phrase 100% consistent with matched boolean
  let phrase =
    typeof obj.phrase === "string" && obj.phrase.trim()
      ? obj.phrase.trim().slice(0, 140)
      : "";

  if (matched) {
    phrase = `Ana! Men bildim — bu ${targetWord.toLowerCase()}!`;
  } else if (
    !phrase ||
    normalizeUzbek(phrase).includes("bildim") ||
    normalizeUzbek(phrase).includes("to'g'ri") ||
    normalizeUzbek(phrase).includes(targetNorm)
  ) {
    phrase =
      mode === "final"
        ? `Men buni ${formatUzbekDative(topGuess)} o'xshatdim.`
        : `Men buni ${formatUzbekDative(topGuess)} o'xshatyapman...`;
  }

  return {
    matched,
    topGuess,
    alternatives,
    phrase,
    confidence,
  };
}

function getUpstreamErrorMessage(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes("API_KEY_INVALID") || msg.includes("PERMISSION_DENIED") || msg.includes("403")) {
    return {
      status: 403,
      message:
        "API kalit noto'g'ri yoki ruxsat berilmagan. Settings > Secrets bo'limini tekshiring.",
    };
  }
  if (msg.includes("RESOURCE_EXHAUSTED") || msg.includes("429")) {
    return {
      status: 429,
      message:
        "So'rovlar limiti tugadi. Biroz kutib qayta urinib ko'ring.",
    };
  }
  if (msg.includes("NOT_FOUND") || msg.includes("404")) {
    return {
      status: 404,
      message: "Tanlangan AI modeli topilmadi.",
    };
  }
  return {
    status: 500,
    message: "Sun'iy intellekt rasmni tahlil qila olmadi. Qayta urinib ko'ring.",
  };
}

const app = express();
app.use(express.json({ limit: "6mb" }));

app.post("/api/guess", async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: "GEMINI_API_KEY topilmadi. Settings > Secrets bo'limida kalitni sozlang.",
      });
      return;
    }

    const body = (req.body ?? {}) as GuessRequestBody;
    const imageDataUrl = typeof body.imageDataUrl === "string" ? body.imageDataUrl : "";
    const targetWord = typeof body.targetWord === "string" ? body.targetWord.trim().slice(0, 60) : "";
    const targetHint = typeof body.targetHint === "string" ? body.targetHint.trim().slice(0, 140) : "";
    const mode: "live" | "final" = body.mode === "final" ? "final" : "live";
    const previousGuesses = Array.isArray(body.previousGuesses)
      ? body.previousGuesses
          .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
          .slice(-6)
      : [];

    if (!targetWord) {
      res.status(400).json({ error: "Vazifa so'zi ko'rsatilmagan." });
      return;
    }

    const parsed = parseDataUrl(imageDataUrl);
    if (!parsed) {
      res.status(400).json({ error: "Rasm formati noto'g'ri yoki juda katta." });
      return;
    }

    const prevText =
      previousGuesses.length > 0
        ? `Previous guesses you already said: ${previousGuesses.join(", ")}.`
        : "";

    const promptText =
      mode === "final"
        ? `This image is a cropped black-on-white hand-drawn doodle from a Quick Draw game.
First, honestly identify what the drawing looks like (write in Uzbek in "topGuess" and "alternatives").
Second, check if it matches the target word: "${targetWord}"${
            targetHint ? ` (English meaning: ${targetHint})` : ""
          }.
Decision rules:
- Set matched=true ONLY if a human looking at this doodle would recognize it as a rough/simple drawing of "${targetWord}" (even cartoonish, crooked, or unfinished — it does NOT need to be artistic!).
- Set matched=false if it is random meaningless lines/scribbles, or clearly depicts a completely different object (e.g., drawing a circle when asked for a car).
- Never guess randomly — be accurate and fair!
Return JSON in Uzbek (Latin script):
- matched: boolean
- topGuess: 1-2 lowercase Uzbek words for what you ACTUALLY see most clearly
- alternatives: up to 3 other lowercase Uzbek nouns it could be
- phrase: short friendly Uzbek sentence (if matched=true: "Ana! Men bildim — bu ${targetWord.toLowerCase()}!"; if matched=false: "Men buni <topGuess>ga o'xshatdim.")
- confidence: 0-100 how sure you are it is "${targetWord}".`
        : `This image is a cropped black-on-white doodle drawn right now in an Uzbek Quick Draw game.
Target word: "${targetWord}"${targetHint ? ` (English: ${targetHint})` : ""}.${
            prevText ? ` Earlier guesses: ${previousGuesses.join(", ")}.` : ""
          }
First honestly identify what the strokes ACTUALLY look like right now.
- If it already resembles "${targetWord}" (even roughly/cartoonishly — basic recognizable shape is drawn, confidence >= 55), set matched=true and phrase="Ana! Men bildim — bu ${targetWord.toLowerCase()}!".
- If it is just a simple partial shape (line, circle, arc, triangle) or looks like something else, set matched=false, put what it ACTUALLY resembles in "topGuess", and write phrase="Men buni <topGuess>ga o'xshatyapman..." (NEVER reveal "${targetWord}" when matched=false!).
Return compact Uzbek JSON.`;

    const timeoutMs = mode === "final" ? 4500 : 4800;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const interaction = await Promise.race([
      ai.interactions.create({
        model: "gemini-helium",
        system_instruction:
          "You are an accurate, honest, fast doodle recognizer speaking natural Uzbek (Latin). Always look closely at the actual black strokes before deciding matched=true or matched=false. Return valid JSON.",
        input: [
          {
            type: "image",
            mime_type: parsed.mimeType,
            data: parsed.data,
          },
          {
            type: "text",
            text: promptText,
          },
        ],
        generation_config: {
          thinking_level: "minimal",
        },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: GUESS_SCHEMA,
        },
        store: false,
      }),
      new Promise<never>((_, reject) => {
        timeoutId = setTimeout(
          () => reject(new Error("AI_TIMEOUT")),
          timeoutMs
        );
      }),
    ]).finally(() => {
      if (timeoutId) clearTimeout(timeoutId);
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({
        error: "AI bo'sh javob qaytardi.",
      });
      return;
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      res.status(502).json({
        error: "AI javobini o'qib bo'lmadi.",
      });
      return;
    }

    const result = sanitizeGuessPayload(parsedJson, targetWord, mode);
    res.json(result);
  } catch (err) {
    if (err instanceof Error && err.message === "AI_TIMEOUT") {
      res.status(504).json({
        error: "AI javobi kechikdi.",
      });
      return;
    }
    console.error("Error in /api/guess:", err);
    const { status, message } = getUpstreamErrorMessage(err);
    res.status(status).json({ error: message });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Tez Chiz! server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
