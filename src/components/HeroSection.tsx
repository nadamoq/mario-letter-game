import { useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { ArrowDownLeft, Compass, Play } from 'lucide-react';
import { HERO_IMAGE } from '../data/alphabet';
import type { PlayerProgress } from '../types/game';

interface HeroSectionProps {
  progress: PlayerProgress;
  onStartGame: () => void;
  onOpenLetter: (letter: string) => void;
}

export function HeroSection({ progress, onStartGame, onOpenLetter }: HeroSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const [imgError, setImgError] = useState(false);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });

  // Scroll-linked parallax motion (compositor-only transforms)
  const imageY = useTransform(scrollYProgress, [0, 1], ['0%', '14%']);
  const imageScale = useTransform(scrollYProgress, [0, 1], [1, 1.08]);
  const tileAY = useTransform(scrollYProgress, [0, 1], [0, -34]);
  const tileBY = useTransform(scrollYProgress, [0, 1], [0, -56]);
  const tileCY = useTransform(scrollYProgress, [0, 1], [0, 26]);
  const tileARotate = useTransform(scrollYProgress, [0, 1], [-6, 8]);
  const tileBRotate = useTransform(scrollYProgress, [0, 1], [5, -7]);

  const stats = [
    {
      label: 'الحروف المتقنة',
      value: `${progress.masteredLetters.length} / 26`,
    },
    {
      label: 'أفضل نتيجة',
      value: String(progress.bestScore),
    },
    {
      label: 'أطول سلسلة',
      value: String(progress.bestStreak),
    },
    {
      label: 'النجوم المكتسبة',
      value: String(progress.totalStars),
    },
  ];

  return (
    <section
      id="top"
      ref={sectionRef}
      className="relative overflow-hidden border-b border-slate-200/80 bg-[#F4F7FB]"
    >
      <div className="mx-auto max-w-[1200px] px-4 pt-10 pb-12 sm:px-6 lg:px-8 lg:pt-14 lg:pb-16">
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Primary text column (RTL right side) */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col justify-center lg:col-span-5"
          >
            <p className="mb-4 text-sm font-medium text-slate-600">
              <span>مغامرة الحروف الإنجليزية</span>
              <span aria-hidden="true" className="mx-2 text-slate-400">·</span>
              <span>مصممة لأبطال العاشرة</span>
            </p>

            <h1 className="text-[clamp(2.15rem,3.8vw,3.35rem)] font-extrabold leading-[1.18] tracking-tight text-slate-900">
              تعلّم الأبجدية الإنجليزية كأنك تلعب مغامرة
            </h1>

            <p className="mt-5 max-w-[46ch] text-base leading-[1.75] text-slate-600 sm:text-[17px]">
              انطلق عبر أربعة عوالم تفاعلية لتتقن نطق الحروف الـ 26، وترسمها بيدك، وتركّب الكلمات بسرعة وتركيز.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onStartGame}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#2563EB] px-6 py-3 text-base font-bold text-white transition-all duration-150 hover:bg-[#1D4ED8] active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                <span>ابدأ اللعب الآن</span>
              </button>

              <a
                href="#journey"
                className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl px-4 py-3 text-base font-bold text-slate-700 transition-colors hover:bg-slate-200/60 hover:text-slate-900 whitespace-nowrap shrink-0"
              >
                <span>استكشف الخريطة</span>
                <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </motion.div>

          {/* Parallax Visual Stage (LTR illustration + floating interactive tiles) */}
          <div className="relative min-h-[300px] sm:min-h-[380px] lg:col-span-7 lg:min-h-[430px]">
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
              className="relative h-full w-full overflow-hidden rounded-2xl border border-slate-200/90 bg-slate-900"
            >
              {!imgError ? (
                <motion.img
                  src={HERO_IMAGE}
                  alt="جزيرة مغامرة مضيئة تمثل رحلة تعلم الحروف الإنجليزية"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  style={{ y: imageY, scale: imageScale }}
                  className="h-full w-full object-cover will-change-transform"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#1D4ED8] via-[#2563EB] to-[#0D9488] p-8 text-white">
                  <Compass className="h-14 w-14 opacity-90" aria-hidden="true" />
                  <p className="font-en mt-4 text-3xl font-extrabold">ABC Quest</p>
                </div>
              )}

              {/* Subtle bottom scrim for clear contrast if needed */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/25 via-transparent to-transparent"
              />
            </motion.div>

            {/* Interactive scroll-reactive letter tiles floating cleanly around stage */}
            <motion.button
              type="button"
              onClick={() => onOpenLetter('A')}
              style={{ y: tileAY, rotate: tileARotate }}
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.95 }}
              aria-label="افتح الحرف A"
              className="font-en absolute -top-4 right-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-slate-200 bg-white text-3xl font-extrabold text-[#2563EB] shadow-lg shadow-slate-900/10 cursor-pointer sm:h-20 sm:w-20 sm:text-4xl will-change-transform"
            >
              A
            </motion.button>

            <motion.button
              type="button"
              onClick={() => onOpenLetter('Q')}
              style={{ y: tileBY, rotate: tileBRotate }}
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.95 }}
              aria-label="افتح الحرف Q"
              className="font-en absolute bottom-8 -right-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-200 bg-white text-2xl font-extrabold text-[#D97706] shadow-lg shadow-slate-900/10 cursor-pointer sm:h-16 sm:w-16 sm:text-3xl will-change-transform"
            >
              Q
            </motion.button>

            <motion.button
              type="button"
              onClick={() => onOpenLetter('Z')}
              style={{ y: tileCY }}
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.95 }}
              aria-label="افتح الحرف Z"
              className="font-en absolute -bottom-4 left-6 flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-200 bg-white text-2xl font-extrabold text-[#4F46E5] shadow-lg shadow-slate-900/10 cursor-pointer sm:h-16 sm:w-16 sm:text-3xl will-change-transform"
            >
              Z
            </motion.button>
          </div>
        </div>

        {/* Full-width 4-column unboxed progress strip */}
        <div className="mt-12 grid grid-cols-2 gap-6 border-t border-slate-200 pt-7 sm:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="flex flex-col gap-1">
              <span className="text-xs font-medium text-slate-500 sm:text-sm">
                {stat.label}
              </span>
              <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums sm:text-[28px]">
                {stat.value}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
