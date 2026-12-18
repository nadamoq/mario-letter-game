import { useRef, useState } from 'react';
import { motion, useScroll, useSpring, useTransform } from 'framer-motion';
import { Check, Compass, Volume2 } from 'lucide-react';
import { ALPHABET, WORLDS } from '../data/alphabet';
import type { LetterEntry, WorldInfo } from '../types/game';
import { soundFx, speakEnglish } from '../utils/audio';

interface WorldJourneyProps {
  masteredLetters: string[];
  tracedLetters: string[];
  soundEnabled: boolean;
  onSelectLetter: (entry: LetterEntry) => void;
}

interface WorldChapterProps {
  world: WorldInfo;
  letters: LetterEntry[];
  masteredLetters: string[];
  tracedLetters: string[];
  soundEnabled: boolean;
  index: number;
  onSelectLetter: (entry: LetterEntry) => void;
}

function WorldChapter({
  world,
  letters,
  masteredLetters,
  tracedLetters,
  soundEnabled,
  index,
  onSelectLetter,
}: WorldChapterProps) {
  const chapterRef = useRef<HTMLDivElement>(null);
  const [imgError, setImgError] = useState(false);

  const { scrollYProgress } = useScroll({
    target: chapterRef,
    offset: ['start end', 'end start'],
  });

  // Smooth continuous scroll-linked parallax per world banner
  const bannerY = useTransform(scrollYProgress, [0, 1], ['-7%', '7%']);
  const bannerScale = useTransform(scrollYProgress, [0, 0.5, 1], [1.08, 1.02, 1.08]);
  const cardDrift = useTransform(scrollYProgress, [0, 0.5, 1], [18, 0, -14]);

  const masteredInWorld = letters.filter((l) => masteredLetters.includes(l.letter)).length;

  return (
    <article
      ref={chapterRef}
      id={`world-${world.id}`}
      className="relative grid grid-cols-1 gap-8 py-12 lg:grid-cols-12 lg:gap-10 lg:py-16"
    >
      {/* Side Scroll-Linked World Banner */}
      <div className="lg:col-span-5">
        <div className="lg:sticky lg:top-24">
          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
            <span className={world.accentTextClass}>{world.chapter}</span>
            <span aria-hidden="true">·</span>
            <span className="font-en">{world.rangeLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              أتقنت {masteredInWorld} من {letters.length}
            </span>
          </div>

          <h3 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            {world.titleAr}
          </h3>
          <p className="mt-2 max-w-[44ch] text-sm leading-7 text-slate-600 sm:text-[15px]">
            {world.descriptionAr}
          </p>

          <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 aspect-[16/10]">
            {!imgError ? (
              <motion.img
                src={world.image}
                alt={`${world.titleAr} - ${world.titleEn}`}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                style={{ y: bannerY, scale: bannerScale }}
                className="h-full w-full object-cover will-change-transform"
              />
            ) : (
              <div
                className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-br ${world.fallbackGradient} p-6 text-white`}
              >
                <Compass className="h-10 w-10" aria-hidden="true" />
                <span className="font-en mt-2 text-xl font-bold">{world.titleEn}</span>
              </div>
            )}
          </div>

          {/* Simple hairline completion bar for this world */}
          <div className="mt-4">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <motion.div
                className={`h-full rounded-full ${world.accentBgClass}`}
                initial={false}
                animate={{ width: `${(masteredInWorld / letters.length) * 100}%` }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Letter Cards with scroll drift + staggered reveal */}
      <motion.div
        style={{ y: cardDrift }}
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7 will-change-transform"
      >
        {letters.map((entry, idx) => {
          const isMastered = masteredLetters.includes(entry.letter);
          const isTraced = tracedLetters.includes(entry.letter);

          return (
            <motion.div
              key={entry.letter}
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 'some' }}
              transition={{
                duration: 0.42,
                delay: Math.min(idx * 0.045, 0.25),
                ease: [0.16, 1, 0.3, 1],
              }}
              className="group relative flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition-all duration-200 hover:-translate-y-1 hover:border-slate-300 hover:shadow-md hover:shadow-slate-900/5"
            >
              <div className="flex items-start justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    soundFx.pop(soundEnabled);
                    onSelectLetter(entry);
                  }}
                  className="text-right cursor-pointer"
                >
                  <div className="flex items-baseline gap-2 font-en">
                    <span className="text-5xl font-extrabold leading-none tracking-tight text-slate-900">
                      {entry.letter}
                    </span>
                    <span className={`text-3xl font-bold leading-none ${world.accentTextClass}`}>
                      {entry.lower}
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    soundFx.pop(soundEnabled);
                    speakEnglish(`${entry.letter}. ${entry.word}`, 0.9);
                  }}
                  aria-label={`استمع لنطق الحرف ${entry.letter}`}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700 transition-colors hover:bg-slate-200 hover:text-slate-900 shrink-0 cursor-pointer"
                >
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundFx.pop(soundEnabled);
                  onSelectLetter(entry);
                }}
                className="mt-5 flex w-full flex-col text-right cursor-pointer"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-en text-lg font-bold text-slate-900">{entry.word}</span>
                  <span className="text-sm font-medium text-slate-600">{entry.wordAr}</span>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <span>نطق: {entry.phoneticAr}</span>
                  {isMastered ? (
                    <span className="inline-flex items-center gap-1 font-bold text-[#059669]">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>متقن</span>
                    </span>
                  ) : isTraced ? (
                    <span className="font-medium text-slate-700">تم الرسم</span>
                  ) : (
                    <span className={`font-bold ${world.accentTextClass} group-hover:underline`}>
                      تعلّم وارسم
                    </span>
                  )}
                </div>
              </button>
            </motion.div>
          );
        })}
      </motion.div>

      {/* Subtle hairline divider between worlds except last */}
      {index < WORLDS.length - 1 && (
        <div
          aria-hidden="true"
          className="col-span-full mt-4 border-b border-slate-200/80"
        />
      )}
    </article>
  );
}

export function WorldJourney({
  masteredLetters,
  tracedLetters,
  soundEnabled,
  onSelectLetter,
}: WorldJourneyProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start center', 'end center'],
  });
  const railScaleY = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
  });

  return (
    <section id="journey" className="relative bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-slate-500">
            خريطة الرحلة · 26 حرفاً عبر 4 عوالم
          </p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            مرّر لاستكشاف كل عالم واضغط على أي حرف
          </h2>
          <p className="mt-3 text-base leading-7 text-slate-600">
            كل بطاقة تفتح مختبر الحرف للاستماع إلى النطق الإنجليزي الواضح، وقراءة الجملة، والتدرب على الرسم باليد مباشرة.
          </p>
        </div>

        {/* Continuous Scroll Motion Track */}
        <div ref={containerRef} className="relative mt-6 lg:pr-8">
          {/* Desktop scroll progress rail */}
          <div
            aria-hidden="true"
            className="hidden lg:block absolute top-12 bottom-12 right-0 w-[3px] rounded-full bg-slate-100"
          >
            <motion.div
              className="h-full w-full origin-top rounded-full bg-gradient-to-b from-[#2563EB] via-[#0D9488] via-60% to-[#4F46E5]"
              style={{ scaleY: railScaleY }}
            />
          </div>

          {WORLDS.map((world, idx) => (
            <WorldChapter
              key={world.id}
              world={world}
              index={idx}
              letters={ALPHABET.filter((item) => item.worldId === world.id)}
              masteredLetters={masteredLetters}
              tracedLetters={tracedLetters}
              soundEnabled={soundEnabled}
              onSelectLetter={onSelectLetter}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
