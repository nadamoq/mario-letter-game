import { Component, useCallback, useEffect, useState, type ReactNode } from 'react';
import { MotionConfig } from 'framer-motion';
import { AlphabetDrawer } from './components/AlphabetDrawer';
import { LetterLabModal } from './components/LetterLabModal';
import { PlatformerGame } from './components/PlatformerGame';
import type { LetterEntry, PlayerProgress } from './types/game';
import { loadProgress, saveProgress } from './utils/storage';

interface ErrorBoundaryState {
  hasError: boolean;
}

class GameErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-[#F4F7FB] p-6 text-center text-slate-900">
          <h1 className="text-2xl font-extrabold">حدث خطأ غير متوقع في اللعبة</h1>
          <p className="mt-2 text-sm text-slate-600">
            اضغط على الزر بالأسفل لإعادة تحميل اللعبة والمتابعة.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 rounded-xl bg-[#2563EB] px-6 py-3 text-sm font-bold text-white hover:bg-[#1D4ED8] cursor-pointer"
          >
            إعادة تشغيل اللعبة
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());
  const [alphabetOpen, setAlphabetOpen] = useState(false);
  const [activeLetter, setActiveLetter] = useState<LetterEntry | null>(null);

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  const handleToggleSound = useCallback(() => {
    setProgress((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
  }, []);

  const handleMarkTraced = useCallback((letter: string) => {
    setProgress((prev) => {
      if (prev.tracedLetters.includes(letter)) return prev;
      return {
        ...prev,
        tracedLetters: [...prev.tracedLetters, letter],
        totalStars: prev.totalStars + 1,
      };
    });
  }, []);

  const handleToggleMastered = useCallback((letter: string) => {
    setProgress((prev) => {
      const exists = prev.masteredLetters.includes(letter);
      return {
        ...prev,
        masteredLetters: exists
          ? prev.masteredLetters.filter((l) => l !== letter)
          : [...prev.masteredLetters, letter],
        totalStars: exists ? prev.totalStars : prev.totalStars + 1,
      };
    });
  }, []);

  const handleRecordResult = useCallback(
    (payload: {
      score: number;
      streak: number;
      starsEarned: number;
      masteredHits: string[];
      wordsBuilt: number;
      wonRound: boolean;
    }) => {
      setProgress((prev) => ({
        ...prev,
        bestScore: Math.max(prev.bestScore, payload.score),
        bestStreak: Math.max(prev.bestStreak, payload.streak),
        totalStars: prev.totalStars + payload.starsEarned,
        gamesPlayed: prev.gamesPlayed + 1,
        wordsBuilt: prev.wordsBuilt + payload.wordsBuilt,
        masteredLetters: Array.from(new Set([...prev.masteredLetters, ...payload.masteredHits])),
      }));
    },
    []
  );

  return (
    <GameErrorBoundary>
      <MotionConfig reducedMotion="user">
        <PlatformerGame
          soundEnabled={progress.soundEnabled}
          onToggleSound={handleToggleSound}
          bestScore={progress.bestScore}
          totalStars={progress.totalStars}
          masteredCount={progress.masteredLetters.length}
          onOpenAlphabet={() => setAlphabetOpen(true)}
          onRecordResult={handleRecordResult}
        />

        <AlphabetDrawer
          open={alphabetOpen}
          masteredLetters={progress.masteredLetters}
          tracedLetters={progress.tracedLetters}
          soundEnabled={progress.soundEnabled}
          onClose={() => setAlphabetOpen(false)}
          onSelectLetter={(entry) => {
            setAlphabetOpen(false);
            setActiveLetter(entry);
          }}
        />

        <LetterLabModal
          entry={activeLetter}
          isMastered={activeLetter ? progress.masteredLetters.includes(activeLetter.letter) : false}
          isTraced={activeLetter ? progress.tracedLetters.includes(activeLetter.letter) : false}
          soundEnabled={progress.soundEnabled}
          onClose={() => setActiveLetter(null)}
          onSelectLetter={setActiveLetter}
          onMarkTraced={handleMarkTraced}
          onToggleMastered={handleToggleMastered}
        />
      </MotionConfig>
    </GameErrorBoundary>
  );
}
