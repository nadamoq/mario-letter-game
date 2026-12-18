import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Heart,
  Play,
  RotateCcw,
  Star,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { ALPHABET, WORD_PUZZLES } from '../data/alphabet';
import type { GameDifficulty, GameMode, GameState, WordPuzzle } from '../types/game';
import { soundFx, speakEnglish } from '../utils/audio';

interface GameArenaProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  bestScore: number;
  onRecordGameResult: (payload: {
    mode: GameMode;
    score: number;
    streak: number;
    starsEarned: number;
    masteredHits: string[];
    wordsBuilt: number;
    wonRound: boolean;
  }) => void;
}

const TOTAL_ROUNDS = 6;
const MAX_LIVES = 3;

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface SoundQuestion {
  target: string;
  word: string;
  wordAr: string;
  options: string[];
}

interface SequenceRound {
  sequence: string[];
  grid: string[];
}

export function GameArena({
  soundEnabled,
  onToggleSound,
  bestScore,
  onRecordGameResult,
}: GameArenaProps) {
  const [mode, setMode] = useState<GameMode>('sound');
  const [difficulty, setDifficulty] = useState<GameDifficulty>('normal');
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');

  // Shared game telemetry
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [lives, setLives] = useState(MAX_LIVES);
  const [round, setRound] = useState(1);
  const [correctCount, setCorrectCount] = useState(0);
  const [missedItems, setMissedItems] = useState<string[]>([]);
  const [masteredHits, setMasteredHits] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'correct' | 'wrong'; text: string } | null>(null);
  const [locked, setLocked] = useState(false);

  // Mode 1: Sound Hunter
  const [soundQ, setSoundQ] = useState<SoundQuestion | null>(null);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);

  // Mode 2: Word Builder
  const [wordPuzzle, setWordPuzzle] = useState<WordPuzzle | null>(null);
  const [wordPool, setWordPool] = useState<{ id: number; char: string; used: boolean }[]>([]);
  const [wordAnswer, setWordAnswer] = useState<{ id: number; char: string }[]>([]);
  const [wordsBuiltCount, setWordsBuiltCount] = useState(0);

  // Mode 3: Speed Sequence
  const [seqRound, setSeqRound] = useState<SequenceRound | null>(null);
  const [seqIndex, setSeqIndex] = useState(0);
  const [seqTimer, setSeqTimer] = useState(15);

  const timeoutRef = useRef<number | null>(null);
  const hasRecordedRef = useRef(false);

  const clearPendingTimeout = useCallback(() => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearPendingTimeout();
  }, [clearPendingTimeout]);

  const buildSoundQuestion = useCallback((diff: GameDifficulty): SoundQuestion => {
    const entry = ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
    const optionCount = diff === 'pro' ? 6 : 4;
    const pool = shuffle(ALPHABET.filter((l) => l.letter !== entry.letter)).slice(0, optionCount - 1);
    const options = shuffle([entry.letter, ...pool.map((p) => p.letter)]);
    return {
      target: entry.letter,
      word: entry.word,
      wordAr: entry.wordAr,
      options,
    };
  }, []);

  const buildWordPuzzle = useCallback((diff: GameDifficulty, usedWord?: string): WordPuzzle => {
    const candidates = WORD_PUZZLES.filter((p) =>
      diff === 'pro' ? true : p.difficulty === 'normal'
    ).filter((p) => p.word !== usedWord);
    return candidates[Math.floor(Math.random() * candidates.length)] || WORD_PUZZLES[0];
  }, []);

  const initWordState = useCallback((puzzle: WordPuzzle, diff: GameDifficulty) => {
    const baseLetters = puzzle.word.split('');
    const distractorsCount = diff === 'pro' ? 2 : 0;
    const distractors = shuffle(
      ALPHABET.map((a) => a.letter).filter((ch) => !baseLetters.includes(ch))
    ).slice(0, distractorsCount);
    const shuffled = shuffle([...baseLetters, ...distractors]).map((char, id) => ({
      id,
      char,
      used: false,
    }));
    setWordPuzzle(puzzle);
    setWordPool(shuffled);
    setWordAnswer([]);
  }, []);

  const buildSequenceRound = useCallback((diff: GameDifficulty): SequenceRound => {
    const length = diff === 'pro' ? 6 : 5;
    const startIdx = Math.floor(Math.random() * (ALPHABET.length - length));
    const sequence = ALPHABET.slice(startIdx, startIdx + length).map((l) => l.letter);
    const distractors = shuffle(
      ALPHABET.map((l) => l.letter).filter((ch) => !sequence.includes(ch))
    ).slice(0, diff === 'pro' ? 4 : 3);
    return {
      sequence,
      grid: shuffle([...sequence, ...distractors]),
    };
  }, []);

  const finishGame = useCallback(
    (finalState: 'ROUND_SUMMARY' | 'GAME_OVER', finalScore: number, finalMaxStreak: number, hits: string[], built: number) => {
      clearPendingTimeout();
      setGameState(finalState);
      if (finalState === 'ROUND_SUMMARY') soundFx.fanfare(soundEnabled);
      else soundFx.wrong(soundEnabled);

      if (!hasRecordedRef.current) {
        hasRecordedRef.current = true;
        const starsEarned = finalState === 'ROUND_SUMMARY'
          ? finalScore >= 60 ? 3 : finalScore >= 40 ? 2 : 1
          : finalScore >= 20 ? 1 : 0;
        onRecordGameResult({
          mode,
          score: finalScore,
          streak: finalMaxStreak,
          starsEarned,
          masteredHits: hits,
          wordsBuilt: built,
          wonRound: finalState === 'ROUND_SUMMARY',
        });
      }
    },
    [clearPendingTimeout, mode, onRecordGameResult, soundEnabled]
  );

  const startGame = useCallback(
    (targetMode: GameMode = mode, targetDiff: GameDifficulty = difficulty) => {
      clearPendingTimeout();
      hasRecordedRef.current = false;
      setMode(targetMode);
      setDifficulty(targetDiff);
      setScore(0);
      setStreak(0);
      setMaxStreak(0);
      setLives(MAX_LIVES);
      setRound(1);
      setCorrectCount(0);
      setMissedItems([]);
      setMasteredHits([]);
      setWordsBuiltCount(0);
      setFeedback(null);
      setLocked(false);
      setSelectedOption(null);
      setGameState('PLAYING');

      if (targetMode === 'sound') {
        const q = buildSoundQuestion(targetDiff);
        setSoundQ(q);
        setTimeout(() => speakEnglish(`${q.target}. ${q.word}`, 0.85), 180);
      } else if (targetMode === 'word') {
        const p = buildWordPuzzle(targetDiff);
        initWordState(p, targetDiff);
      } else {
        const seq = buildSequenceRound(targetDiff);
        setSeqRound(seq);
        setSeqIndex(0);
        setSeqTimer(targetDiff === 'pro' ? 14 : 20);
      }
    },
    [buildSequenceRound, buildSoundQuestion, buildWordPuzzle, clearPendingTimeout, difficulty, initWordState, mode]
  );

  const advanceRoundOrFinish = useCallback(
    (
      nextLives: number,
      nextRound: number,
      nextScore: number,
      nextMaxStreak: number,
      nextHits: string[],
      nextBuilt: number
    ) => {
      if (nextLives <= 0) {
        finishGame('GAME_OVER', nextScore, nextMaxStreak, nextHits, nextBuilt);
        return;
      }
      if (nextRound > TOTAL_ROUNDS) {
        finishGame('ROUND_SUMMARY', nextScore, nextMaxStreak, nextHits, nextBuilt);
        return;
      }
      setRound(nextRound);
      setFeedback(null);
      setLocked(false);
      setSelectedOption(null);

      if (mode === 'sound') {
        const q = buildSoundQuestion(difficulty);
        setSoundQ(q);
        setTimeout(() => speakEnglish(`${q.target}. ${q.word}`, 0.85), 120);
      } else if (mode === 'word') {
        const p = buildWordPuzzle(difficulty, wordPuzzle?.word);
        initWordState(p, difficulty);
      } else {
        const seq = buildSequenceRound(difficulty);
        setSeqRound(seq);
        setSeqIndex(0);
        setSeqTimer(difficulty === 'pro' ? 14 : 20);
      }
    },
    [buildSequenceRound, buildSoundQuestion, buildWordPuzzle, difficulty, finishGame, initWordState, mode, wordPuzzle?.word]
  );

  // Sound Hunter handler
  const handleSoundPick = useCallback(
    (choice: string) => {
      if (locked || !soundQ || gameState !== 'PLAYING') return;
      setLocked(true);
      setSelectedOption(choice);

      if (choice === soundQ.target) {
        const newStreak = streak + 1;
        const newMaxStreak = Math.max(maxStreak, newStreak);
        const bonus = newStreak >= 3 ? 15 : 10;
        const newScore = score + bonus;
        const newHits = [...masteredHits, soundQ.target];
        setStreak(newStreak);
        setMaxStreak(newMaxStreak);
        setScore(newScore);
        setCorrectCount((c) => c + 1);
        setMasteredHits(newHits);
        setFeedback({ type: 'correct', text: `إجابة صحيحة! ${soundQ.target} — ${soundQ.word}` });
        soundFx.correct(soundEnabled, newStreak);
        timeoutRef.current = window.setTimeout(() => {
          advanceRoundOrFinish(lives, round + 1, newScore, newMaxStreak, newHits, wordsBuiltCount);
        }, 780);
      } else {
        const newLives = lives - 1;
        setLives(newLives);
        setStreak(0);
        setMissedItems((prev) => [...prev, `${soundQ.target} (${soundQ.word})`]);
        setFeedback({ type: 'wrong', text: `الصحيح هو ${soundQ.target} لكلمة ${soundQ.word}` });
        soundFx.wrong(soundEnabled);
        timeoutRef.current = window.setTimeout(() => {
          advanceRoundOrFinish(newLives, round + 1, score, maxStreak, masteredHits, wordsBuiltCount);
        }, 1050);
      }
    },
    [advanceRoundOrFinish, gameState, lives, locked, masteredHits, maxStreak, round, score, soundEnabled, soundQ, streak, wordsBuiltCount]
  );

  // Word Builder handlers
  const handlePickWordTile = useCallback(
    (tileId: number) => {
      if (locked || !wordPuzzle || gameState !== 'PLAYING') return;
      const tile = wordPool.find((t) => t.id === tileId);
      if (!tile || tile.used) return;
      if (wordAnswer.length >= wordPuzzle.word.length) return;

      soundFx.pop(soundEnabled);
      const nextPool = wordPool.map((t) => (t.id === tileId ? { ...t, used: true } : t));
      const nextAnswer = [...wordAnswer, { id: tile.id, char: tile.char }];
      setWordPool(nextPool);
      setWordAnswer(nextAnswer);

      if (nextAnswer.length === wordPuzzle.word.length) {
        const attempt = nextAnswer.map((a) => a.char).join('');
        setLocked(true);
        if (attempt === wordPuzzle.word) {
          const newStreak = streak + 1;
          const newMaxStreak = Math.max(maxStreak, newStreak);
          const bonus = difficulty === 'pro' ? 20 : 15;
          const newScore = score + bonus;
          const newBuilt = wordsBuiltCount + 1;
          const newHits = [...masteredHits, wordPuzzle.word[0]];
          setStreak(newStreak);
          setMaxStreak(newMaxStreak);
          setScore(newScore);
          setCorrectCount((c) => c + 1);
          setWordsBuiltCount(newBuilt);
          setMasteredHits(newHits);
          setFeedback({ type: 'correct', text: `أحسنت! كوّنت كلمة ${wordPuzzle.word}` });
          soundFx.correct(soundEnabled, newStreak);
          speakEnglish(wordPuzzle.word, 0.9);
          timeoutRef.current = window.setTimeout(() => {
            advanceRoundOrFinish(lives, round + 1, newScore, newMaxStreak, newHits, newBuilt);
          }, 950);
        } else {
          const newLives = lives - 1;
          setLives(newLives);
          setStreak(0);
          setMissedItems((prev) => [...prev, wordPuzzle.word]);
          setFeedback({ type: 'wrong', text: `حاول مجدداً — الكلمة هي ${wordPuzzle.word}` });
          soundFx.wrong(soundEnabled);
          timeoutRef.current = window.setTimeout(() => {
            advanceRoundOrFinish(newLives, round + 1, score, maxStreak, masteredHits, wordsBuiltCount);
          }, 1150);
        }
      }
    },
    [advanceRoundOrFinish, difficulty, gameState, lives, locked, masteredHits, maxStreak, round, score, soundEnabled, streak, wordAnswer, wordPool, wordPuzzle, wordsBuiltCount]
  );

  const handleRemoveAnswerTile = useCallback(
    (idx: number) => {
      if (locked || gameState !== 'PLAYING') return;
      const item = wordAnswer[idx];
      if (!item) return;
      soundFx.pop(soundEnabled);
      setWordAnswer((prev) => prev.filter((_, i) => i !== idx));
      setWordPool((prev) => prev.map((t) => (t.id === item.id ? { ...t, used: false } : t)));
    },
    [gameState, locked, soundEnabled, wordAnswer]
  );

  // Sequence timer
  useEffect(() => {
    if (gameState !== 'PLAYING' || mode !== 'sequence' || locked) return;
    const interval = window.setInterval(() => {
      setSeqTimer((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          setLocked(true);
          const newLives = lives - 1;
          setLives(newLives);
          setStreak(0);
          if (seqRound) {
            setMissedItems((m) => [...m, seqRound.sequence.join(' → ')]);
          }
          setFeedback({ type: 'wrong', text: 'انتهى الوقت! لننتقل للجولة التالية' });
          soundFx.wrong(soundEnabled);
          timeoutRef.current = window.setTimeout(() => {
            advanceRoundOrFinish(newLives, round + 1, score, maxStreak, masteredHits, wordsBuiltCount);
          }, 1000);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [advanceRoundOrFinish, gameState, lives, locked, masteredHits, maxStreak, mode, round, score, seqRound, soundEnabled, wordsBuiltCount]);

  // Sequence pick
  const handleSeqPick = useCallback(
    (letter: string) => {
      if (locked || !seqRound || gameState !== 'PLAYING') return;
      const expected = seqRound.sequence[seqIndex];
      if (letter === expected) {
        const nextIdx = seqIndex + 1;
        setSeqIndex(nextIdx);
        soundFx.pop(soundEnabled);

        if (nextIdx >= seqRound.sequence.length) {
          setLocked(true);
          const newStreak = streak + 1;
          const newMaxStreak = Math.max(maxStreak, newStreak);
          const timeBonus = seqTimer >= 8 ? 5 : 0;
          const newScore = score + 15 + timeBonus;
          const newHits = [...masteredHits, ...seqRound.sequence.slice(0, 1)];
          setStreak(newStreak);
          setMaxStreak(newMaxStreak);
          setScore(newScore);
          setCorrectCount((c) => c + 1);
          setMasteredHits(newHits);
          setFeedback({ type: 'correct', text: `ممتاز! ترتيب مثالي (+${15 + timeBonus} نقطة)` });
          soundFx.correct(soundEnabled, newStreak);
          timeoutRef.current = window.setTimeout(() => {
            advanceRoundOrFinish(lives, round + 1, newScore, newMaxStreak, newHits, wordsBuiltCount);
          }, 850);
        }
      } else {
        setLocked(true);
        const newLives = lives - 1;
        setLives(newLives);
        setStreak(0);
        setMissedItems((prev) => [...prev, `${seqRound.sequence.join(' → ')}`]);
        setFeedback({ type: 'wrong', text: `الحرف المطلوب كان ${expected}` });
        soundFx.wrong(soundEnabled);
        timeoutRef.current = window.setTimeout(() => {
          advanceRoundOrFinish(newLives, round + 1, score, maxStreak, masteredHits, wordsBuiltCount);
        }, 1000);
      }
    },
    [advanceRoundOrFinish, gameState, lives, locked, masteredHits, maxStreak, round, score, seqIndex, seqRound, seqTimer, soundEnabled, streak, wordsBuiltCount]
  );

  // Keyboard shortcuts during gameplay
  useEffect(() => {
    if (gameState !== 'PLAYING' || locked) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const upper = e.key.toUpperCase();
      if (mode === 'word') {
        if (e.key === 'Backspace' && wordAnswer.length > 0) {
          handleRemoveAnswerTile(wordAnswer.length - 1);
          return;
        }
        if (/^[A-Z]$/.test(upper)) {
          const available = wordPool.find((t) => !t.used && t.char === upper);
          if (available) handlePickWordTile(available.id);
        }
      } else if (mode === 'sound' && /^[A-Z]$/.test(upper) && soundQ?.options.includes(upper)) {
        handleSoundPick(upper);
      } else if (mode === 'sequence' && /^[A-Z]$/.test(upper) && seqRound?.grid.includes(upper)) {
        handleSeqPick(upper);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, handlePickWordTile, handleRemoveAnswerTile, handleSeqPick, handleSoundPick, locked, mode, seqRound, soundQ, wordAnswer.length, wordPool]);

  const modeTabs = useMemo(
    () => [
      { id: 'sound' as GameMode, label: 'استمع واختر', desc: 'ميّز صوت الحرف الإنجليزي السريع' },
      { id: 'word' as GameMode, label: 'رتّب الكلمة', desc: 'اجمع الحروف لتكوين الكلمة الصحيحة' },
      { id: 'sequence' as GameMode, label: 'سباق الترتيب', desc: 'اضغط الحروف حسب تسلسل الأبجدية' },
    ],
    []
  );

  const accuracy = Math.round((correctCount / TOTAL_ROUNDS) * 100);
  const starsEarned =
    gameState === 'ROUND_SUMMARY'
      ? score >= 60 ? 3 : score >= 40 ? 2 : 1
      : score >= 20 ? 1 : 0;

  return (
    <section
      id="games"
      className="border-t border-b border-slate-200/80 bg-[#F4F7FB] py-16 sm:py-20"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-xl">
            <p className="text-sm font-medium text-slate-500">
              ساحة الألعاب · 3 تحديات تفاعلية
            </p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              اختبر مهارتك واجمع النجوم
            </h2>
          </div>

          {/* Mode Selector Tabs (Interactive buttons allowed!) */}
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/70 p-1">
            {modeTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  soundFx.pop(soundEnabled);
                  clearPendingTimeout();
                  setMode(tab.id);
                  setGameState('TITLE_MENU');
                  setFeedback(null);
                }}
                className={`rounded-lg px-4 py-2 text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Game Arena Container (single-elevation clean surface) */}
        <div className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {/* Tidy Unobtrusive Game HUD */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-slate-50/70 px-5 py-3.5 sm:px-6">
            <div className="flex flex-wrap items-center gap-5 text-sm font-bold text-slate-700">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-medium text-slate-500">النقاط</span>
                <span className="font-mono text-base text-slate-900 tabular-nums">{score}</span>
              </div>

              <div className="flex items-center gap-1.5">
                <Zap className="h-4 w-4 text-[#D97706]" aria-hidden="true" />
                <span className="text-xs font-medium text-slate-500">السلسلة</span>
                <span className="font-mono text-base text-slate-900 tabular-nums">{streak}</span>
              </div>

              <div className="flex items-center gap-1.5">
                <Heart className="h-4 w-4 fill-[#E11D48] text-[#E11D48]" aria-hidden="true" />
                <span className="font-mono text-base text-slate-900 tabular-nums">
                  {lives} / {MAX_LIVES}
                </span>
              </div>

              {gameState === 'PLAYING' && (
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-medium text-slate-500">الجولة</span>
                  <span className="font-mono text-base text-slate-900 tabular-nums">
                    {round} / {TOTAL_ROUNDS}
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onToggleSound}
                aria-label={soundEnabled ? 'كتم الصوت' : 'تشغيل الصوت'}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
              >
                {soundEnabled ? (
                  <>
                    <Volume2 className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                    <span>الصوت مفعل</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <span>صامت</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Arena Interactive Body */}
          <div className="min-h-[380px] p-6 sm:p-10 flex flex-col justify-center">
            <AnimatePresence mode="wait">
              {gameState === 'TITLE_MENU' && (
                <motion.div
                  key={`menu-${mode}`}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.2 }}
                  className="mx-auto flex max-w-xl flex-col items-center text-center"
                >
                  <p className="text-sm font-medium text-[#2563EB]">
                    أفضل نتيجة شخصية: <span className="font-mono tabular-nums">{bestScore}</span>
                  </p>
                  <h3 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
                    {modeTabs.find((m) => m.id === mode)?.label}
                  </h3>
                  <p className="mt-3 text-base leading-7 text-slate-600">
                    {mode === 'sound' &&
                      'استمع إلى نطق الحرف والكلمة بالإنجليزية، ثم اضغط على الحرف الصحيح بسرعة لتكسب نقاط السلسلة.'}
                    {mode === 'word' &&
                      'اقرأ التلميح بالعربية وركّب الكلمة الإنجليزية عبر الضغط على الحروف أو الكتابة مباشرة من لوحة المفاتيح.'}
                    {mode === 'sequence' &&
                      'اختر الحروف المتتالية حسب ترتيب الأبجدية الإنجليزية قبل أن ينتهي العداد.'}
                  </p>

                  {/* Difficulty toggle */}
                  <div className="mt-6 flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                    <button
                      type="button"
                      onClick={() => setDifficulty('normal')}
                      className={`rounded-md px-4 py-1.5 text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        difficulty === 'normal'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      المستوى العادي
                    </button>
                    <button
                      type="button"
                      onClick={() => setDifficulty('pro')}
                      className={`rounded-md px-4 py-1.5 text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        difficulty === 'pro'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      المستوى المتقدم
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => startGame(mode, difficulty)}
                    className="mt-7 inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#2563EB] px-8 py-3 text-base font-bold text-white transition-all hover:bg-[#1D4ED8] active:scale-[0.98] cursor-pointer whitespace-nowrap"
                  >
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    <span>ابدأ اللعبة</span>
                  </button>
                </motion.div>
              )}

              {gameState === 'PLAYING' && mode === 'sound' && soundQ && (
                <motion.div
                  key={`sound-${round}-${soundQ.target}`}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.2 }}
                  className="mx-auto w-full max-w-2xl text-center"
                >
                  <p className="text-sm font-medium text-slate-500">
                    اضغط للاستماع ثم اختر الحرف الذي سمعته
                  </p>

                  <div className="mt-5 flex flex-col items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => speakEnglish(`${soundQ.target}. ${soundQ.word}`, 0.85)}
                      className="inline-flex min-h-[56px] items-center gap-2.5 rounded-2xl bg-[#2563EB] px-7 py-3.5 text-base font-bold text-white transition-transform hover:bg-[#1D4ED8] active:scale-[0.97] cursor-pointer"
                    >
                      <Volume2 className="h-5 w-5" aria-hidden="true" />
                      <span>أعد تشغيل الصوت</span>
                    </button>
                    <p className="text-sm text-slate-600">
                      معنى الكلمة: <span className="font-bold text-slate-900">{soundQ.wordAr}</span>
                    </p>
                  </div>

                  <div
                    className={`mt-8 grid gap-4 ${
                      soundQ.options.length === 6 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'
                    }`}
                  >
                    {soundQ.options.map((opt) => {
                      const isCorrect = opt === soundQ.target;
                      const isPicked = opt === selectedOption;
                      let stateClass =
                        'border-slate-200 bg-white text-slate-900 hover:-translate-y-1 hover:border-[#2563EB] hover:bg-[#EFF6FF]';
                      if (locked) {
                        if (isCorrect) {
                          stateClass = 'border-[#059669] bg-[#ECFDF5] text-[#047857]';
                        } else if (isPicked) {
                          stateClass = 'border-[#E11D48] bg-[#FFF1F2] text-[#BE123C]';
                        } else {
                          stateClass = 'border-slate-200 bg-slate-50 text-slate-400';
                        }
                      }

                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={locked}
                          onClick={() => handleSoundPick(opt)}
                          className={`font-en flex h-24 items-center justify-center rounded-2xl border-2 text-4xl font-extrabold transition-all duration-150 cursor-pointer ${stateClass}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {gameState === 'PLAYING' && mode === 'word' && wordPuzzle && (
                <motion.div
                  key={`word-${round}-${wordPuzzle.word}`}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.2 }}
                  className="mx-auto w-full max-w-2xl text-center"
                >
                  <p className="text-xs font-medium text-slate-500">
                    التصنيف: {wordPuzzle.categoryAr}
                    <span aria-hidden="true" className="mx-2">·</span>
                    عدد الحروف: {wordPuzzle.word.length}
                  </p>
                  <h3 className="mt-2 text-xl font-extrabold text-slate-900 sm:text-2xl">
                    {wordPuzzle.clueAr}
                  </h3>

                  <button
                    type="button"
                    onClick={() => speakEnglish(wordPuzzle.word, 0.85)}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>تلميح صوتي</span>
                  </button>

                  {/* Answer slots (LTR for English spelling!) */}
                  <div
                    dir="ltr"
                    className="mt-7 flex flex-wrap items-center justify-center gap-2.5"
                  >
                    {wordPuzzle.word.split('').map((_, idx) => {
                      const filled = wordAnswer[idx];
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => filled && handleRemoveAnswerTile(idx)}
                          disabled={!filled || locked}
                          aria-label={filled ? `إزالة الحرف ${filled.char}` : 'خانة فارغة'}
                          className={`font-en flex h-14 w-12 items-center justify-center rounded-xl border-2 text-2xl font-extrabold transition-all sm:h-16 sm:w-14 ${
                            filled
                              ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8] cursor-pointer hover:bg-[#DBEAFE]'
                              : 'border-dashed border-slate-300 bg-slate-50 text-slate-400'
                          }`}
                        >
                          {filled ? filled.char : ''}
                        </button>
                      );
                    })}
                  </div>

                  {/* Letter Pool */}
                  <div
                    dir="ltr"
                    className="mt-8 flex flex-wrap items-center justify-center gap-2.5"
                  >
                    {wordPool.map((tile) => (
                      <button
                        key={tile.id}
                        type="button"
                        disabled={tile.used || locked}
                        onClick={() => handlePickWordTile(tile.id)}
                        className={`font-en flex h-13 w-13 items-center justify-center rounded-xl border text-xl font-extrabold transition-all duration-150 ${
                          tile.used
                            ? 'border-slate-200 bg-slate-100 text-slate-300 cursor-default scale-95'
                            : 'border-slate-300 bg-white text-slate-900 shadow-sm hover:-translate-y-0.5 hover:border-[#2563EB] hover:text-[#2563EB] cursor-pointer'
                        }`}
                      >
                        {tile.char}
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}

              {gameState === 'PLAYING' && mode === 'sequence' && seqRound && (
                <motion.div
                  key={`seq-${round}`}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.2 }}
                  className="mx-auto w-full max-w-2xl text-center"
                >
                  <div className="flex flex-wrap items-center justify-center gap-4 text-sm text-slate-600">
                    <span>اضغط الحروف بالترتيب الأبجدي التصاعدي</span>
                    <span className="font-mono font-bold tabular-nums text-[#D97706]">
                      الوقت المتبقي: {seqTimer}s
                    </span>
                  </div>

                  {/* Progress Sequence Row */}
                  <div
                    dir="ltr"
                    className="mt-6 flex flex-wrap items-center justify-center gap-2"
                  >
                    {seqRound.sequence.map((ch, idx) => {
                      const done = idx < seqIndex;
                      const current = idx === seqIndex;
                      return (
                        <div
                          key={ch}
                          className={`font-en flex h-12 w-12 items-center justify-center rounded-xl border-2 text-lg font-extrabold transition-all ${
                            done
                              ? 'border-[#059669] bg-[#ECFDF5] text-[#047857]'
                              : current
                              ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]'
                              : 'border-dashed border-slate-300 bg-slate-50 text-slate-400'
                          }`}
                        >
                          {done ? ch : idx === 0 ? ch : '?'}
                        </div>
                      );
                    })}
                  </div>

                  {/* Shuffled Target Grid */}
                  <div
                    dir="ltr"
                    className="mt-8 grid grid-cols-4 gap-3 sm:gap-4"
                  >
                    {seqRound.grid.map((ch) => {
                      const isDone = seqRound.sequence.slice(0, seqIndex).includes(ch);
                      return (
                        <button
                          key={ch}
                          type="button"
                          disabled={locked || isDone}
                          onClick={() => handleSeqPick(ch)}
                          className={`font-en flex h-20 items-center justify-center rounded-2xl border-2 text-3xl font-extrabold transition-all duration-150 ${
                            isDone
                              ? 'border-slate-200 bg-slate-100 text-slate-300 scale-95 cursor-default'
                              : 'border-slate-200 bg-white text-slate-900 hover:-translate-y-1 hover:border-[#2563EB] hover:bg-[#EFF6FF] cursor-pointer'
                          }`}
                        >
                          {ch}
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {(gameState === 'ROUND_SUMMARY' || gameState === 'GAME_OVER') && (
                <motion.div
                  key="summary"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="mx-auto flex max-w-lg flex-col items-center text-center"
                >
                  <div className="flex items-center gap-2">
                    {[1, 2, 3].map((starNum) => (
                      <Star
                        key={starNum}
                        className={`h-8 w-8 ${
                          starNum <= starsEarned
                            ? 'fill-[#F59E0B] text-[#D97706]'
                            : 'text-slate-200'
                        }`}
                        aria-hidden="true"
                      />
                    ))}
                  </div>

                  <h3 className="mt-4 text-3xl font-extrabold text-slate-900">
                    {gameState === 'ROUND_SUMMARY' ? 'أداء رائع!' : 'انتهت المحاولات'}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600">
                    {gameState === 'ROUND_SUMMARY'
                      ? 'أكملت الجولة بنجاح وأضفت نجوماً جديدة لرصيدك.'
                      : 'لا بأس! كل محاولة تقرّبك من إتقان جميع الحروف.'}
                  </p>

                  <div className="mt-6 grid w-full grid-cols-3 gap-4 border-y border-slate-200 py-4">
                    <div>
                      <p className="text-xs text-slate-500">النتيجة</p>
                      <p className="font-mono mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                        {score}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">الدقة</p>
                      <p className="font-mono mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                        {accuracy}%
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">أطول سلسلة</p>
                      <p className="font-mono mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                        {maxStreak}
                      </p>
                    </div>
                  </div>

                  {missedItems.length > 0 && (
                    <div className="mt-5 w-full rounded-xl bg-slate-50 p-4 text-right">
                      <p className="text-xs font-bold text-slate-600">للمراجعة في المرة القادمة:</p>
                      <p className="font-en mt-1.5 text-sm font-medium text-slate-800">
                        {missedItems.join(' · ')}
                      </p>
                    </div>
                  )}

                  <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => startGame(mode, difficulty)}
                      className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#2563EB] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#1D4ED8] cursor-pointer whitespace-nowrap"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      <span>العب مرة أخرى</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const nextMode: GameMode =
                          mode === 'sound' ? 'word' : mode === 'word' ? 'sequence' : 'sound';
                        startGame(nextMode, difficulty);
                      }}
                      className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-800 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                    >
                      <span>جرّب التحدي التالي</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Feedback Banner */}
            <AnimatePresence>
              {feedback && gameState === 'PLAYING' && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  className={`mx-auto mt-6 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold ${
                    feedback.type === 'correct'
                      ? 'bg-[#ECFDF5] text-[#047857]'
                      : 'bg-[#FFF1F2] text-[#BE123C]'
                  }`}
                >
                  {feedback.type === 'correct' && <Check className="h-4 w-4" aria-hidden="true" />}
                  <span>{feedback.text}</span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
