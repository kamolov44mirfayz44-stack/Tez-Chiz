export type GamePhase =
  | "TITLE_MENU"
  | "ROUND_PROMPT"
  | "DRAWING"
  | "ROUND_FEEDBACK"
  | "RESULTS";

export interface WordItem {
  id: string;
  word: string;
  hint: string;
}

export interface GuessResult {
  matched: boolean;
  topGuess: string;
  alternatives: string[];
  phrase: string;
  confidence: number;
}

export interface RoundRecord {
  roundNumber: number;
  word: WordItem;
  imageDataUrl: string;
  hasDrawing: boolean;
  matched: boolean;
  topGuess: string;
  alternatives: string[];
  phrase: string;
  confidence: number;
  timeUsedSeconds: number;
  error?: string;
}

export interface PlayerStats {
  bestScore: number;
  gamesPlayed: number;
  perfectGames: number;
}
