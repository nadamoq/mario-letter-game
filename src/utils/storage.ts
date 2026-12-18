import type { Achievement, PlayerProgress } from '../types/game';

const STORAGE_KEY = 'abc_quest_progress_v1';

export const DEFAULT_PROGRESS: PlayerProgress = {
  masteredLetters: [],
  tracedLetters: [],
  bestScore: 0,
  bestStreak: 0,
  totalStars: 0,
  gamesPlayed: 0,
  wordsBuilt: 0,
  sequencesWon: 0,
  soundRoundsWon: 0,
  soundEnabled: true,
};

export function loadProgress(): PlayerProgress {
  if (typeof window === 'undefined') return DEFAULT_PROGRESS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return {
      masteredLetters: Array.isArray(parsed.masteredLetters)
        ? Array.from(new Set(parsed.masteredLetters.filter((l) => typeof l === 'string' && l.length === 1)))
        : [],
      tracedLetters: Array.isArray(parsed.tracedLetters)
        ? Array.from(new Set(parsed.tracedLetters.filter((l) => typeof l === 'string' && l.length === 1)))
        : [],
      bestScore: typeof parsed.bestScore === 'number' && Number.isFinite(parsed.bestScore) ? parsed.bestScore : 0,
      bestStreak: typeof parsed.bestStreak === 'number' && Number.isFinite(parsed.bestStreak) ? parsed.bestStreak : 0,
      totalStars: typeof parsed.totalStars === 'number' && Number.isFinite(parsed.totalStars) ? parsed.totalStars : 0,
      gamesPlayed: typeof parsed.gamesPlayed === 'number' && Number.isFinite(parsed.gamesPlayed) ? parsed.gamesPlayed : 0,
      wordsBuilt: typeof parsed.wordsBuilt === 'number' && Number.isFinite(parsed.wordsBuilt) ? parsed.wordsBuilt : 0,
      sequencesWon: typeof parsed.sequencesWon === 'number' && Number.isFinite(parsed.sequencesWon) ? parsed.sequencesWon : 0,
      soundRoundsWon:
        typeof parsed.soundRoundsWon === 'number' && Number.isFinite(parsed.soundRoundsWon) ? parsed.soundRoundsWon : 0,
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function saveProgress(progress: PlayerProgress) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearProgress(): PlayerProgress {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  return { ...DEFAULT_PROGRESS };
}

export function computeAchievements(progress: PlayerProgress): Achievement[] {
  const masteredCount = progress.masteredLetters.length;
  const tracedCount = progress.tracedLetters.length;
  return [
    {
      id: 'first-letter',
      titleAr: 'أول خطوة',
      requirementAr: 'أتقن حرفك الأول من الخريطة',
      unlocked: masteredCount >= 1,
      progressLabel: `${Math.min(masteredCount, 1)} / 1`,
    },
    {
      id: 'tracer-5',
      titleAr: 'رسّام الحروف',
      requirementAr: 'تدرّب على رسم 5 حروف',
      unlocked: tracedCount >= 5,
      progressLabel: `${Math.min(tracedCount, 5)} / 5`,
    },
    {
      id: 'word-builder',
      titleAr: 'مهندس الكلمات',
      requirementAr: 'ركّب 5 كلمات صحيحة في التحدي',
      unlocked: progress.wordsBuilt >= 5,
      progressLabel: `${Math.min(progress.wordsBuilt, 5)} / 5`,
    },
    {
      id: 'streak-5',
      titleAr: 'سلسلة ذهبية',
      requirementAr: 'حقق 5 إجابات صحيحة متتالية',
      unlocked: progress.bestStreak >= 5,
      progressLabel: `${Math.min(progress.bestStreak, 5)} / 5`,
    },
    {
      id: 'explorer-13',
      titleAr: 'نصف الرحلة',
      requirementAr: 'اكتشف وأتقن 13 حرفاً إنجليزياً',
      unlocked: masteredCount >= 13,
      progressLabel: `${Math.min(masteredCount, 13)} / 13`,
    },
    {
      id: 'champion-26',
      titleAr: 'بطل الأبجدية',
      requirementAr: 'أتقن جميع الحروف الـ 26',
      unlocked: masteredCount >= 26,
      progressLabel: `${Math.min(masteredCount, 26)} / 26`,
    },
  ];
}
