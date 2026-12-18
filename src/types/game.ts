export type WorldId = 'start' | 'forest' | 'valley' | 'peak';

export type GameMode = 'sound' | 'word' | 'sequence';

export type GameDifficulty = 'normal' | 'pro';

export type GameState = 'TITLE_MENU' | 'PLAYING' | 'ROUND_SUMMARY' | 'GAME_OVER';

export interface LetterEntry {
  letter: string;
  lower: string;
  worldId: WorldId;
  phoneticAr: string;
  soundCue: string;
  word: string;
  wordAr: string;
  sentence: string;
  sentenceAr: string;
  bonusWords: { en: string; ar: string }[];
  tipAr: string;
}

export interface WorldInfo {
  id: WorldId;
  chapter: string;
  titleAr: string;
  titleEn: string;
  rangeLabel: string;
  descriptionAr: string;
  image: string;
  accentHex: string;
  accentBgClass: string;
  accentTextClass: string;
  accentBorderClass: string;
  accentSoftClass: string;
  fallbackGradient: string;
}

export interface WordPuzzle {
  word: string;
  clueAr: string;
  categoryAr: string;
  difficulty: GameDifficulty;
}

export interface PlayerProgress {
  masteredLetters: string[];
  tracedLetters: string[];
  bestScore: number;
  bestStreak: number;
  totalStars: number;
  gamesPlayed: number;
  wordsBuilt: number;
  sequencesWon: number;
  soundRoundsWon: number;
  soundEnabled: boolean;
}

export interface Achievement {
  id: string;
  titleAr: string;
  requirementAr: string;
  unlocked: boolean;
  progressLabel: string;
}
