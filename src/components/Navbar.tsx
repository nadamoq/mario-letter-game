import { motion, useScroll, useSpring } from 'framer-motion';

interface NavbarProps {
  onStartChallenge: () => void;
}

const NAV_LINKS = [
  { href: '#journey', label: 'الخريطة' },
  { href: '#games', label: 'ساحة الألعاب' },
  { href: '#practice', label: 'لوحة الحروف' },
  { href: '#achievements', label: 'الإنجازات' },
];

export function Navbar({ onStartChallenge }: NavbarProps) {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 32,
    restDelta: 0.001,
  });

  return (
    <header className="sticky top-0 z-40 h-14 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
      <div className="mx-auto flex h-full max-w-[1200px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-element wordmark */}
        <a
          href="#top"
          className="font-en text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          ABC Quest
        </a>

        {/* Zone 2: 4 concise single-line nav links */}
        <nav
          aria-label="التنقل الرئيسي"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="relative py-1 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 after:absolute after:bottom-0 after:right-0 after:h-[2px] after:w-0 after:bg-[#2563EB] after:transition-all after:duration-200 hover:after:w-full"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: 1 primary action */}
        <button
          type="button"
          onClick={onStartChallenge}
          className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-bold text-white transition-colors duration-150 hover:bg-[#1D4ED8] active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
        >
          ابدأ التحدي
        </button>
      </div>

      {/* Scroll-linked progress hairline */}
      <motion.div
        aria-hidden="true"
        className="absolute bottom-[-1px] right-0 left-0 h-[2px] origin-right bg-[#2563EB]"
        style={{ scaleX }}
      />
    </header>
  );
}
