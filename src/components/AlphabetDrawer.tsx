import { AnimatePresence, motion } from 'framer-motion';
import { Check, Volume2, X } from 'lucide-react';
import { ALPHABET, WORLDS } from '../data/alphabet';
import type { LetterEntry } from '../types/game';
import { soundFx, speakEnglish } from '../utils/audio';

interface AlphabetDrawerProps {
  open: boolean;
  masteredLetters: string[];
  tracedLetters: string[];
  soundEnabled: boolean;
  onClose: () => void;
  onSelectLetter: (entry: LetterEntry) => void;
}

export function AlphabetDrawer({
  open,
  masteredLetters,
  tracedLetters,
  soundEnabled,
  onClose,
  onSelectLetter,
}: AlphabetDrawerProps) {
  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="alphabet-guide-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex max-h-[88vh] w-full max-w-[900px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 id="alphabet-guide-title" className="text-lg font-extrabold text-slate-900">
                  دليل الحروف الإنجليزية (A–Z)
                </h2>
                <p className="text-xs text-slate-500">
                  اضغط على أي حرف لفتح مختبر النطق والرسم باليد · متقن{' '}
                  <span className="font-mono font-bold tabular-nums">
                    {masteredLetters.length} / 26
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق دليل الحروف"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="overflow-y-auto p-5 sm:p-6">
              <div dir="ltr" className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
                {ALPHABET.map((entry) => {
                  const world = WORLDS.find((w) => w.id === entry.worldId) ?? WORLDS[0];
                  const isMastered = masteredLetters.includes(entry.letter);
                  const isTraced = tracedLetters.includes(entry.letter);
                  return (
                    <div
                      key={entry.letter}
                      className={`group relative rounded-xl border p-3 transition-all hover:-translate-y-0.5 hover:shadow-md ${
                        isMastered
                          ? 'border-[#059669]/40 bg-[#ECFDF5]/60'
                          : isTraced
                          ? 'border-[#2563EB]/30 bg-[#EFF6FF]/60'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <button
                          type="button"
                          onClick={() => {
                            soundFx.pop(soundEnabled);
                            onSelectLetter(entry);
                          }}
                          className="text-left cursor-pointer"
                        >
                          <div className="flex items-baseline gap-1 font-en">
                            <span className="text-2xl font-extrabold text-slate-900">
                              {entry.letter}
                            </span>
                            <span className={`text-base font-bold ${world.accentTextClass}`}>
                              {entry.lower}
                            </span>
                          </div>
                        </button>
                        <button
                          type="button"
                          aria-label={`استمع للحرف ${entry.letter}`}
                          onClick={() => {
                            soundFx.pop(soundEnabled);
                            speakEnglish(`${entry.letter}. ${entry.word}`, 0.9);
                          }}
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900 cursor-pointer"
                        >
                          <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          soundFx.pop(soundEnabled);
                          onSelectLetter(entry);
                        }}
                        className="mt-2 block w-full text-left cursor-pointer"
                      >
                        <p className="font-en text-xs font-bold text-slate-800 truncate">
                          {entry.word}
                        </p>
                        <div className="mt-0.5 flex items-center justify-between text-[11px] text-slate-500">
                          <span className="truncate">{entry.wordAr}</span>
                          {isMastered && (
                            <Check className="h-3.5 w-3.5 shrink-0 text-[#059669]" aria-hidden="true" />
                          )}
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
