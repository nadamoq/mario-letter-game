import { useState } from 'react';
import { motion } from 'framer-motion';
import { Award, Check, RotateCcw } from 'lucide-react';
import { ALPHABET } from '../data/alphabet';
import type { Achievement, LetterEntry, PlayerProgress } from '../types/game';
import { soundFx } from '../utils/audio';

interface ProgressSectionProps {
  progress: PlayerProgress;
  achievements: Achievement[];
  onSelectLetter: (entry: LetterEntry) => void;
  onResetProgress: () => void;
}

export function ProgressSection({
  progress,
  achievements,
  onSelectLetter,
  onResetProgress,
}: ProgressSectionProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <section className="bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        {/* Quick A-Z Practice Matrix */}
        <div id="practice" className="scroll-mt-20">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-sm font-medium text-slate-500">
                لوحة الحروف السريعة · {progress.masteredLetters.length} من 26 متقن
              </p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                اختر أي حرف لمراجعته فوراً
              </h2>
            </div>

            <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-3 w-3 rounded bg-[#059669]" aria-hidden="true" />
                متقن
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-3 w-3 rounded bg-[#2563EB]/20 border border-[#2563EB]/40" aria-hidden="true" />
                تم الرسم
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-3 w-3 rounded bg-slate-100 border border-slate-200" aria-hidden="true" />
                قيد الاكتشاف
              </span>
            </div>
          </div>

          <div dir="ltr" className="mt-6 grid grid-cols-5 gap-2.5 sm:grid-cols-9 lg:grid-cols-13">
            {ALPHABET.map((entry) => {
              const isMastered = progress.masteredLetters.includes(entry.letter);
              const isTraced = progress.tracedLetters.includes(entry.letter);
              return (
                <motion.button
                  key={entry.letter}
                  type="button"
                  whileHover={{ y: -3 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={() => {
                    soundFx.pop(progress.soundEnabled);
                    onSelectLetter(entry);
                  }}
                  aria-label={`افتح الحرف ${entry.letter}`}
                  className={`font-en flex h-12 flex-col items-center justify-center rounded-xl border text-base font-extrabold transition-colors cursor-pointer ${
                    isMastered
                      ? 'border-[#059669] bg-[#059669] text-white'
                      : isTraced
                      ? 'border-[#2563EB]/40 bg-[#EFF6FF] text-[#1D4ED8]'
                      : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-400 hover:bg-white'
                  }`}
                >
                  <span>{entry.letter}</span>
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* Achievements Section */}
        <div id="achievements" className="mt-16 scroll-mt-20 border-t border-slate-200 pt-14">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-sm font-medium text-slate-500">
                الإنجازات · تُحفظ تلقائياً على جهازك
              </p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                شارات التقدّم التي جمعتها
              </h2>
            </div>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>إعادة ضبط التقدّم</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                  }}
                  className="rounded-lg bg-[#E11D48] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#BE123C] cursor-pointer whitespace-nowrap"
                >
                  تأكيد المسح
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                >
                  إلغاء
                </button>
              </div>
            )}
          </div>

          <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {achievements.map((ach, idx) => (
              <motion.div
                key={ach.id}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 'some' }}
                transition={{ duration: 0.35, delay: idx * 0.04 }}
                className={`flex items-start justify-between gap-4 rounded-2xl border p-5 ${
                  ach.unlocked
                    ? 'border-[#059669]/30 bg-[#ECFDF5]/50'
                    : 'border-slate-200 bg-slate-50/50'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      ach.unlocked ? 'bg-[#059669] text-white' : 'bg-slate-200/80 text-slate-500'
                    }`}
                  >
                    {ach.unlocked ? (
                      <Check className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <Award className="h-5 w-5" aria-hidden="true" />
                    )}
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{ach.titleAr}</h3>
                    <p className="mt-1 text-xs leading-5 text-slate-600">{ach.requirementAr}</p>
                  </div>
                </div>

                <span className="font-mono text-xs font-bold text-slate-600 tabular-nums whitespace-nowrap">
                  {ach.progressLabel}
                </span>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
