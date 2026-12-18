import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Eraser,
  Lightbulb,
  Volume2,
  X,
} from 'lucide-react';
import { ALPHABET, WORLDS } from '../data/alphabet';
import type { LetterEntry } from '../types/game';
import { soundFx, speakEnglish } from '../utils/audio';

interface LetterLabModalProps {
  entry: LetterEntry | null;
  isMastered: boolean;
  isTraced: boolean;
  soundEnabled: boolean;
  onClose: () => void;
  onSelectLetter: (entry: LetterEntry) => void;
  onMarkTraced: (letter: string) => void;
  onToggleMastered: (letter: string) => void;
}

export function LetterLabModal({
  entry,
  isMastered,
  isTraced,
  soundEnabled,
  onClose,
  onSelectLetter,
  onMarkTraced,
  onToggleMastered,
}: LetterLabModalProps) {
  const [traceCase, setTraceCase] = useState<'upper' | 'lower'>('upper');
  const [hasDrawn, setHasDrawn] = useState(false);
  const [strokeCount, setStrokeCount] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  const world = entry ? WORLDS.find((w) => w.id === entry.worldId) ?? WORLDS[0] : WORLDS[0];
  const currentIndex = entry ? ALPHABET.findIndex((item) => item.letter === entry.letter) : -1;

  // Draw guide letter + reset canvas when letter or case changes
  useEffect(() => {
    if (!entry) return;
    setHasDrawn(false);
    setStrokeCount(0);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = 340;
    const height = 210;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawGuide(ctx, width, height, traceCase === 'upper' ? entry.letter : entry.lower);
  }, [entry, traceCase]);

  // Escape & arrow keyboard shortcuts
  useEffect(() => {
    if (!entry) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && currentIndex < ALPHABET.length - 1) {
        onSelectLetter(ALPHABET[currentIndex + 1]);
      } else if (e.key === 'ArrowRight' && currentIndex > 0) {
        onSelectLetter(ALPHABET[currentIndex - 1]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [entry, currentIndex, onClose, onSelectLetter]);

  function drawGuide(ctx: CanvasRenderingContext2D, w: number, h: number, char: string) {
    ctx.clearRect(0, 0, w, h);

    // Notebook writing lines
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    [46, 108, 170].forEach((y) => {
      ctx.beginPath();
      ctx.moveTo(20, y);
      ctx.lineTo(w - 20, y);
      ctx.stroke();
    });
    ctx.setLineDash([]);

    // Dotted outline guide letter
    ctx.font = '800 138px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#E2E8F0';
    ctx.fillText(char, w / 2, h / 2 + 4);
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 5]);
    ctx.strokeText(char, w / 2, h / 2 + 4);
    ctx.setLineDash([]);
  }

  function getPoint(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 340,
      y: ((e.clientY - rect.top) / rect.height) * 210,
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    lastPointRef.current = getPoint(e);
    setHasDrawn(true);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || !lastPointRef.current || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const next = getPoint(e);
    ctx.strokeStyle = world.accentHex;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(next.x, next.y);
    ctx.stroke();
    lastPointRef.current = next;
  }

  function handlePointerUp() {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastPointRef.current = null;
    setStrokeCount((prev) => prev + 1);
  }

  function handleClearCanvas() {
    if (!entry || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    drawGuide(ctx, 340, 210, traceCase === 'upper' ? entry.letter : entry.lower);
    setHasDrawn(false);
    setStrokeCount(0);
    soundFx.pop(soundEnabled);
  }

  function handleCompleteTrace() {
    if (!entry) return;
    onMarkTraced(entry.letter);
    soundFx.mastered(soundEnabled);
  }

  return (
    <AnimatePresence>
      {entry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="letter-lab-title"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/55 backdrop-blur-[2px]"
          />

          {/* Modal Sheet */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 14 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 max-h-[90vh] w-full max-w-[820px] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            {/* Header bar */}
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <span className={world.accentTextClass}>{world.titleAr}</span>
                <span aria-hidden="true">·</span>
                <span>مختبر الحرف</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {currentIndex + 1} / {ALPHABET.length}
                </span>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق مختبر الحرف"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {/* Body */}
            <div className="grid grid-cols-1 gap-8 p-6 md:grid-cols-12">
              {/* Info & Pronunciation Column */}
              <div className="flex flex-col justify-between md:col-span-6">
                <div>
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-baseline gap-3 font-en">
                      <span
                        id="letter-lab-title"
                        className="text-7xl font-extrabold leading-none text-slate-900"
                      >
                        {entry.letter}
                      </span>
                      <span className={`text-5xl font-bold leading-none ${world.accentTextClass}`}>
                        {entry.lower}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        soundFx.pop(soundEnabled);
                        speakEnglish(`${entry.letter}. ${entry.word}`, 0.88);
                      }}
                      className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white transition-transform active:scale-[0.97] cursor-pointer ${world.accentBgClass}`}
                    >
                      <Volume2 className="h-4 w-4" aria-hidden="true" />
                      <span>اسمع الحرف</span>
                    </button>
                  </div>

                  <p className="mt-3 text-sm text-slate-600">
                    <span>النطق بالعربية: {entry.phoneticAr}</span>
                    <span aria-hidden="true" className="mx-2 text-slate-300">·</span>
                    <span className="font-en font-medium text-slate-700">{entry.soundCue}</span>
                  </p>

                  {/* Main Example Word & Sentence */}
                  <div className="mt-5 rounded-xl bg-slate-50 p-4 border border-slate-200/70">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="font-en text-2xl font-bold text-slate-900">{entry.word}</p>
                        <p className="text-sm font-medium text-slate-600">{entry.wordAr}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          soundFx.pop(soundEnabled);
                          speakEnglish(entry.sentence, 0.88);
                        }}
                        aria-label="استمع للجملة"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
                      >
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>اسمع الجملة</span>
                      </button>
                    </div>
                    <p className="font-en mt-3 text-sm font-medium text-slate-800">
                      {entry.sentence}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">{entry.sentenceAr}</p>
                  </div>

                  {/* Bonus clickable words */}
                  <div className="mt-5">
                    <p className="text-xs font-bold text-slate-500">كلمات إضافية (اضغط لسماعها)</p>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {entry.bonusWords.map((item) => (
                        <button
                          key={item.en}
                          type="button"
                          onClick={() => {
                            soundFx.pop(soundEnabled);
                            speakEnglish(item.en, 0.9);
                          }}
                          className="rounded-xl border border-slate-200 bg-white p-2.5 text-center transition-colors hover:border-slate-300 hover:bg-slate-50 cursor-pointer"
                        >
                          <span className="font-en block text-sm font-bold text-slate-900 truncate">
                            {item.en}
                          </span>
                          <span className="mt-0.5 block text-[11px] text-slate-500 truncate">
                            {item.ar}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Memory Tip */}
                <div className="mt-5 flex items-start gap-2.5 rounded-xl bg-amber-50/70 p-3.5 text-xs leading-6 text-amber-950 border border-amber-200/70">
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
                  <p>{entry.tipAr}</p>
                </div>
              </div>

              {/* Interactive Canvas Tracing Column */}
              <div className="flex flex-col justify-between md:col-span-6">
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <h4 className="text-sm font-bold text-slate-900">تدرّب على رسم الحرف</h4>
                    <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                      <button
                        type="button"
                        onClick={() => setTraceCase('upper')}
                        className={`rounded-md px-3 py-1 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          traceCase === 'upper'
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        كبير <span className="font-en">{entry.letter}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTraceCase('lower')}
                        className={`rounded-md px-3 py-1 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          traceCase === 'lower'
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        صغير <span className="font-en">{entry.lower}</span>
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-[#F8FAFC]">
                    <canvas
                      ref={canvasRef}
                      onPointerDown={handlePointerDown}
                      onPointerMove={handlePointerMove}
                      onPointerUp={handlePointerUp}
                      onPointerLeave={handlePointerUp}
                      className="h-[210px] w-full touch-none cursor-crosshair"
                      aria-label={`لوحة رسم الحرف ${traceCase === 'upper' ? entry.letter : entry.lower}`}
                    />
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleClearCanvas}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                    >
                      <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>مسح اللوحة</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleCompleteTrace}
                      disabled={!hasDrawn && !isTraced}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        isTraced
                          ? 'bg-[#059669]/10 text-[#059669]'
                          : hasDrawn
                          ? 'bg-[#059669] text-white hover:bg-[#047857]'
                          : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isTraced ? 'تم إتقان الرسم' : strokeCount > 0 ? 'اعتمد الرسم' : 'ارسم فوق الخط'}</span>
                    </button>
                  </div>
                </div>

                {/* Mastery Toggle */}
                <button
                  type="button"
                  onClick={() => {
                    onToggleMastered(entry.letter);
                    if (!isMastered) soundFx.mastered(soundEnabled);
                    else soundFx.pop(soundEnabled);
                  }}
                  className={`mt-6 flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold transition-all cursor-pointer ${
                    isMastered
                      ? 'bg-[#059669] text-white hover:bg-[#047857]'
                      : 'bg-slate-900 text-white hover:bg-slate-800'
                  }`}
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>{isMastered ? 'أتقنت هذا الحرف بالفعل' : 'ضع علامة: أتقنت هذا الحرف'}</span>
                </button>
              </div>
            </div>

            {/* Footer Prev / Next Navigation */}
            <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-3.5">
              <button
                type="button"
                disabled={currentIndex <= 0}
                onClick={() => {
                  soundFx.pop(soundEnabled);
                  onSelectLetter(ALPHABET[currentIndex - 1]);
                }}
                className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-bold text-slate-700 hover:bg-slate-200/70 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
                <span>الحرف السابق</span>
              </button>

              <button
                type="button"
                disabled={currentIndex >= ALPHABET.length - 1}
                onClick={() => {
                  soundFx.pop(soundEnabled);
                  onSelectLetter(ALPHABET[currentIndex + 1]);
                }}
                className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-bold text-slate-700 hover:bg-slate-200/70 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
              >
                <span>الحرف التالي</span>
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
