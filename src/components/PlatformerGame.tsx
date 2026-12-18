import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Heart,
  Play,
  RotateCcw,
  Star,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { ALPHABET, WORD_PUZZLES } from '../data/alphabet';
import type { GameDifficulty, GameState, WordPuzzle } from '../types/game';
import { soundFx, speakEnglish } from '../utils/audio';

interface PlatformerGameProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  bestScore: number;
  totalStars: number;
  masteredCount: number;
  onOpenAlphabet: () => void;
  onRecordResult: (payload: {
    score: number;
    streak: number;
    starsEarned: number;
    masteredHits: string[];
    wordsBuilt: number;
    wonRound: boolean;
  }) => void;
}

interface BiomeTheme {
  nameAr: string;
  skyTop: string;
  skyBottom: string;
  hillFar: string;
  hillNear: string;
  groundTop: string;
  groundMid: string;
  groundDeep: string;
  blockBase: string;
  blockHighlight: string;
  blockShadow: string;
  cloudTint: string;
}

const BIOMES: BiomeTheme[] = [
  {
    nameAr: 'جزيرة البداية',
    skyTop: '#2563EB',
    skyBottom: '#BAE6FD',
    hillFar: '#60A5FA',
    hillNear: '#16A34A',
    groundTop: '#22C55E',
    groundMid: '#B45309',
    groundDeep: '#78350F',
    blockBase: '#F59E0B',
    blockHighlight: '#FDE68A',
    blockShadow: '#B45309',
    cloudTint: '#FFFFFF',
  },
  {
    nameAr: 'غابة الأصوات',
    skyTop: '#0F766E',
    skyBottom: '#A7F3D0',
    hillFar: '#2DD4BF',
    hillNear: '#047857',
    groundTop: '#10B981',
    groundMid: '#92400E',
    groundDeep: '#451A03',
    blockBase: '#F59E0B',
    blockHighlight: '#FEF08A',
    blockShadow: '#92400E',
    cloudTint: '#F0FDFA',
  },
  {
    nameAr: 'وادي السرعة',
    skyTop: '#0284C7',
    skyBottom: '#FDE68A',
    hillFar: '#F59E0B',
    hillNear: '#D97706',
    groundTop: '#FBBF24',
    groundMid: '#C2410C',
    groundDeep: '#7C2D12',
    blockBase: '#2563EB',
    blockHighlight: '#93C5FD',
    blockShadow: '#1E3A8A',
    cloudTint: '#FFFBEB',
  },
  {
    nameAr: 'قمة الأبطال',
    skyTop: '#1E1B4B',
    skyBottom: '#6366F1',
    hillFar: '#4338CA',
    hillNear: '#312E81',
    groundTop: '#38BDF8',
    groundMid: '#334155',
    groundDeep: '#0F172A',
    blockBase: '#F59E0B',
    blockHighlight: '#FEF08A',
    blockShadow: '#92400E',
    cloudTint: '#E0E7FF',
  },
];

interface LetterBlock {
  id: number;
  char: string;
  x: number;
  y: number;
  baseY: number;
  w: number;
  h: number;
  state: 'idle' | 'done' | 'wrong';
  bumpOffset: number;
  bumpVel: number;
  shakeTimer: number;
  bobPhase: number;
}

interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Coin {
  id: number;
  x: number;
  y: number;
  collected: boolean;
  phase: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  shape: 'circle' | 'star' | 'rect';
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface PlayerBody {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  onGround: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  runCycle: number;
  squashX: number;
  squashY: number;
  invincibleTimer: number;
  happyTimer: number;
  hurtTimer: number;
  scarfTrail: { x: number; y: number }[];
}

interface Cloud {
  x: number;
  y: number;
  scale: number;
  speed: number;
}

const LOGICAL_H = 540;
const GROUND_Y = 446;
const GRAVITY = 2050;
const MOVE_ACCEL = 2600;
const MOVE_MAX_SPEED = 325;
const AIR_CONTROL = 0.88;
const FRICTION = 2200;
const JUMP_VY = -755;
const COYOTE_TIME = 0.12;
const JUMP_BUFFER_TIME = 0.14;
const WORDS_PER_RUN = 5;
const MAX_LIVES = 3;

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawStarShape(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number
) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function PlatformerGame({
  soundEnabled,
  onToggleSound,
  bestScore,
  totalStars,
  masteredCount,
  onOpenAlphabet,
  onRecordResult,
}: PlatformerGameProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // React UI state mirrored minimally for HUD overlays
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [difficulty, setDifficulty] = useState<GameDifficulty>('normal');
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(MAX_LIVES);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [wordIndex, setWordIndex] = useState(0);
  const [currentPuzzle, setCurrentPuzzle] = useState<WordPuzzle>(WORD_PUZZLES[2]); // STAR
  const [letterPos, setLetterPos] = useState(0);
  const [statusBanner, setStatusBanner] = useState<{ type: 'ok' | 'bad' | 'win'; text: string } | null>(null);
  const [hudShake, setHudShake] = useState(false);
  const [wordsCompleted, setWordsCompleted] = useState(0);
  const [activeControl, setActiveControl] = useState<{ left: boolean; right: boolean; jump: boolean }>({
    left: false,
    right: false,
    jump: false,
  });

  // Refs synced with the 60fps canvas loop
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const gameStateRef = useRef<GameState>(gameState);
  gameStateRef.current = gameState;
  const difficultyRef = useRef<GameDifficulty>(difficulty);
  difficultyRef.current = difficulty;

  const inputRef = useRef({
    left: false,
    right: false,
    jumpHeld: false,
    jumpJustPressed: false,
  });

  const worldRef = useRef<{
    worldWidth: number;
    viewWidth: number;
    cameraX: number;
    cameraShake: number;
    time: number;
    biomeIdx: number;
    puzzle: WordPuzzle;
    letterPos: number;
    score: number;
    lives: number;
    streak: number;
    maxStreak: number;
    wordIndex: number;
    wordsCompleted: number;
    masteredHits: string[];
    usedWords: string[];
    transitionTimer: number;
    transitionAction: 'none' | 'next_word' | 'summary' | 'gameover';
    blocks: LetterBlock[];
    platforms: Platform[];
    coins: Coin[];
    particles: Particle[];
    floaters: FloatingText[];
    clouds: Cloud[];
    player: PlayerBody;
  }>({
    worldWidth: 1200,
    viewWidth: 960,
    cameraX: 0,
    cameraShake: 0,
    time: 0,
    biomeIdx: 0,
    puzzle: WORD_PUZZLES[2],
    letterPos: 0,
    score: 0,
    lives: MAX_LIVES,
    streak: 0,
    maxStreak: 0,
    wordIndex: 0,
    wordsCompleted: 0,
    masteredHits: [],
    usedWords: [],
    transitionTimer: 0,
    transitionAction: 'none',
    blocks: [],
    platforms: [],
    coins: [],
    particles: [],
    floaters: [],
    clouds: [
      { x: 100, y: 78, scale: 1.0, speed: 14 },
      { x: 380, y: 128, scale: 0.78, speed: 10 },
      { x: 690, y: 66, scale: 1.15, speed: 18 },
      { x: 980, y: 118, scale: 0.9, speed: 12 },
      { x: 1260, y: 84, scale: 1.05, speed: 15 },
    ],
    player: {
      x: 110,
      y: GROUND_Y - 58,
      w: 44,
      h: 58,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: true,
      coyoteTimer: COYOTE_TIME,
      jumpBufferTimer: 0,
      runCycle: 0,
      squashX: 1,
      squashY: 1,
      invincibleTimer: 0,
      happyTimer: 0,
      hurtTimer: 0,
      scarfTrail: [],
    },
  });

  const hasRecordedRef = useRef(false);
  const bannerTimerRef = useRef<number | null>(null);

  const showBanner = useCallback((type: 'ok' | 'bad' | 'win', text: string, ms = 1100) => {
    if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    setStatusBanner({ type, text });
    bannerTimerRef.current = window.setTimeout(() => {
      setStatusBanner(null);
      bannerTimerRef.current = null;
    }, ms);
  }, []);

  const pickNextPuzzle = useCallback((diff: GameDifficulty, usedWords: string[]): WordPuzzle => {
    const pool = WORD_PUZZLES.filter((p) => (diff === 'pro' ? true : p.difficulty === 'normal'));
    const fresh = pool.filter((p) => !usedWords.includes(p.word));
    const list = fresh.length > 0 ? fresh : pool;
    return list[Math.floor(Math.random() * list.length)];
  }, []);

  const buildLevel = useCallback((puzzle: WordPuzzle, diff: GameDifficulty, biomeIdx: number) => {
    const w = worldRef.current;
    const wordLetters = puzzle.word.split('');
    const distractorCount = diff === 'pro' ? 3 : 2;
    const distractors = shuffle(
      ALPHABET.map((a) => a.letter).filter((ch) => !wordLetters.includes(ch))
    ).slice(0, distractorCount);

    const allChars = shuffle([...wordLetters, ...distractors]);
    const spacing = 128;
    const contentW = allChars.length * spacing - (spacing - 64);
    const totalW = Math.max(1080, contentW + 320);
    const startX = Math.max(180, Math.round((totalW - contentW) / 2));

    // Classic Mario floating letter blocks at easy, fun jump height
    const blocks: LetterBlock[] = allChars.map((char, idx) => ({
      id: idx,
      char,
      x: startX + idx * spacing,
      y: GROUND_Y - 144,
      baseY: GROUND_Y - 144,
      w: 64,
      h: 64,
      state: 'idle',
      bumpOffset: 0,
      bumpVel: 0,
      shakeTimer: 0,
      bobPhase: idx * 0.65,
    }));

    // Clear, obstacle-free ground underneath all floating letter blocks
    const platforms: Platform[] = [];

    // Bonus floating coins above alternating letter blocks
    const coins: Coin[] = [];
    let coinId = 1;
    blocks.forEach((b, idx) => {
      if (idx % 2 === 0) {
        coins.push({ id: coinId++, x: b.x + b.w / 2, y: b.baseY - 44, collected: false, phase: idx * 0.9 });
      }
    });

    w.worldWidth = totalW;
    w.biomeIdx = biomeIdx % BIOMES.length;
    w.puzzle = puzzle;
    w.letterPos = 0;
    w.blocks = blocks;
    w.platforms = platforms;
    w.coins = coins;
    w.particles = [];
    w.floaters = [];
    w.transitionTimer = 0;
    w.transitionAction = 'none';
    w.cameraX = 0;
    w.player.x = 76;
    w.player.y = GROUND_Y - w.player.h;
    w.player.vx = 0;
    w.player.vy = 0;
    w.player.facing = 1;
    w.player.onGround = true;
    w.player.invincibleTimer = 0;
    w.player.happyTimer = 0;
    w.player.hurtTimer = 0;
    w.player.scarfTrail = [];

    setCurrentPuzzle(puzzle);
    setLetterPos(0);
  }, []);

  // Initialize attractive live world on mount
  useEffect(() => {
    const initial = WORD_PUZZLES.find((p) => p.word === 'STAR') || WORD_PUZZLES[0];
    buildLevel(initial, 'normal', 0);
  }, [buildLevel]);

  const startGame = useCallback(
    (targetDiff: GameDifficulty = difficulty) => {
      soundFx.unlock();
      soundFx.pop(soundEnabledRef.current);
      hasRecordedRef.current = false;
      setDifficulty(targetDiff);
      difficultyRef.current = targetDiff;

      const w = worldRef.current;
      w.score = 0;
      w.lives = MAX_LIVES;
      w.streak = 0;
      w.maxStreak = 0;
      w.wordIndex = 0;
      w.wordsCompleted = 0;
      w.masteredHits = [];
      w.usedWords = [];

      const first = pickNextPuzzle(targetDiff, []);
      w.usedWords.push(first.word);
      buildLevel(first, targetDiff, 0);

      setScore(0);
      setLives(MAX_LIVES);
      setStreak(0);
      setMaxStreak(0);
      setWordIndex(0);
      setWordsCompleted(0);
      setStatusBanner(null);
      setGameState('PLAYING');
      gameStateRef.current = 'PLAYING';

      setTimeout(() => {
        speakEnglish(first.word, 0.85);
      }, 220);
    },
    [buildLevel, difficulty, pickNextPuzzle]
  );

  // Keyboard Listeners (Arrows + WASD + Space)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const code = e.code;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (code === 'ArrowLeft' || code === 'KeyA') {
        inputRef.current.left = true;
        setActiveControl((prev) => ({ ...prev, left: true }));
      }
      if (code === 'ArrowRight' || code === 'KeyD') {
        inputRef.current.right = true;
        setActiveControl((prev) => ({ ...prev, right: true }));
      }
      if (code === 'ArrowUp' || code === 'Space' || code === 'KeyW') {
        soundFx.unlock();
        if (!inputRef.current.jumpHeld) {
          inputRef.current.jumpJustPressed = true;
        }
        inputRef.current.jumpHeld = true;
        setActiveControl((prev) => ({ ...prev, jump: true }));
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === 'ArrowLeft' || code === 'KeyA') {
        inputRef.current.left = false;
        setActiveControl((prev) => ({ ...prev, left: false }));
      }
      if (code === 'ArrowRight' || code === 'KeyD') {
        inputRef.current.right = false;
        setActiveControl((prev) => ({ ...prev, right: false }));
      }
      if (code === 'ArrowUp' || code === 'Space' || code === 'KeyW') {
        inputRef.current.jumpHeld = false;
        setActiveControl((prev) => ({ ...prev, jump: false }));
      }
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Touch / Mouse control helpers
  const setMoveDir = useCallback((dir: 'left' | 'right', active: boolean) => {
    soundFx.unlock();
    inputRef.current[dir] = active;
    setActiveControl((prev) => ({ ...prev, [dir]: active }));
  }, []);

  const setJumpButton = useCallback((active: boolean) => {
    soundFx.unlock();
    if (active && !inputRef.current.jumpHeld) {
      inputRef.current.jumpJustPressed = true;
    }
    inputRef.current.jumpHeld = active;
    setActiveControl((prev) => ({ ...prev, jump: active }));
  }, []);

  // Main 60fps Canvas Game Loop & Renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    function spawnBurst(
      x: number,
      y: number,
      count: number,
      colors: string[],
      shape: Particle['shape'] = 'star',
      speed = 240
    ) {
      const w = worldRef.current;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
        const mag = speed * (0.45 + Math.random() * 0.7);
        w.particles.push({
          x,
          y,
          vx: Math.cos(angle) * mag,
          vy: Math.sin(angle) * mag - 90,
          size: shape === 'star' ? 6 + Math.random() * 5 : 4 + Math.random() * 4,
          color: colors[i % colors.length],
          life: 0,
          maxLife: 0.45 + Math.random() * 0.45,
          shape,
        });
      }
    }

    function addFloater(x: number, y: number, text: string, color: string) {
      worldRef.current.floaters.push({
        x,
        y,
        vy: -78,
        text,
        color,
        life: 0,
        maxLife: 0.95,
      });
    }

    function resize() {
      if (!canvas || !container) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      const viewW = (rect.width / rect.height) * LOGICAL_H;
      worldRef.current.viewWidth = Math.max(420, viewW);
    }

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    function step(now: number) {
      if (!canvas || !ctx) return;
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(rawDt, 0.05);

      const w = worldRef.current;
      w.time += dt;

      // Drifting clouds run even on the title menu for a lively animated world!
      for (const cloud of w.clouds) {
        cloud.x += cloud.speed * dt;
        if (cloud.x > w.worldWidth + 240) cloud.x = -160;
      }

      // Decay screen shake
      if (w.cameraShake > 0) {
        w.cameraShake = Math.max(0, w.cameraShake - dt * 28);
      }

      // Update particles & floaters
      for (let i = w.particles.length - 1; i >= 0; i--) {
        const pt = w.particles[i];
        pt.life += dt;
        pt.vy += 680 * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        if (pt.life >= pt.maxLife) w.particles.splice(i, 1);
      }
      for (let i = w.floaters.length - 1; i >= 0; i--) {
        const ft = w.floaters[i];
        ft.life += dt;
        ft.y += ft.vy * dt;
        ft.vy *= 0.96;
        if (ft.life >= ft.maxLife) w.floaters.splice(i, 1);
      }

      // Block spring animations
      for (const b of w.blocks) {
        if (b.bumpOffset !== 0 || b.bumpVel !== 0) {
          const springK = 280;
          const damp = 18;
          b.bumpVel += (-springK * b.bumpOffset - damp * b.bumpVel) * dt;
          b.bumpOffset += b.bumpVel * dt;
          if (Math.abs(b.bumpOffset) < 0.4 && Math.abs(b.bumpVel) < 4) {
            b.bumpOffset = 0;
            b.bumpVel = 0;
          }
        }
        if (b.shakeTimer > 0) {
          b.shakeTimer = Math.max(0, b.shakeTimer - dt);
          if (b.shakeTimer === 0 && b.state === 'wrong') {
            b.state = 'idle';
          }
        }
      }

      // Handle delayed level/state transitions
      if (w.transitionTimer > 0 && w.transitionAction !== 'none') {
        w.transitionTimer -= dt;
        if (w.transitionTimer <= 0) {
          const action = w.transitionAction;
          w.transitionAction = 'none';
          if (action === 'next_word') {
            const nextIdx = w.wordIndex + 1;
            const nextPuzzle = pickNextPuzzle(difficultyRef.current, w.usedWords);
            w.usedWords.push(nextPuzzle.word);
            w.wordIndex = nextIdx;
            setWordIndex(nextIdx);
            buildLevel(nextPuzzle, difficultyRef.current, nextIdx);
            setTimeout(() => speakEnglish(nextPuzzle.word, 0.85), 140);
          } else if (action === 'summary' || action === 'gameover') {
            const finalState = action === 'summary' ? 'ROUND_SUMMARY' : 'GAME_OVER';
            setGameState(finalState);
            gameStateRef.current = finalState;
            if (!hasRecordedRef.current) {
              hasRecordedRef.current = true;
              const stars =
                finalState === 'ROUND_SUMMARY'
                  ? w.lives === MAX_LIVES
                    ? 3
                    : 2
                  : w.wordsCompleted >= 1
                  ? 1
                  : 0;
              onRecordResult({
                score: w.score,
                streak: w.maxStreak,
                starsEarned: stars,
                masteredHits: w.masteredHits,
                wordsBuilt: w.wordsCompleted,
                wonRound: finalState === 'ROUND_SUMMARY',
              });
            }
          }
        }
      }

      // Physics update during active gameplay
      const p = w.player;
      if (gameStateRef.current === 'PLAYING') {
        if (p.invincibleTimer > 0) p.invincibleTimer = Math.max(0, p.invincibleTimer - dt);
        if (p.happyTimer > 0) p.happyTimer = Math.max(0, p.happyTimer - dt);
        if (p.hurtTimer > 0) p.hurtTimer = Math.max(0, p.hurtTimer - dt);

        // Horizontal movement
        const dir = (inputRef.current.right ? 1 : 0) - (inputRef.current.left ? 1 : 0);
        const accel = p.onGround ? MOVE_ACCEL : MOVE_ACCEL * AIR_CONTROL;
        if (dir !== 0) {
          p.vx += dir * accel * dt;
          p.vx = Math.max(-MOVE_MAX_SPEED, Math.min(MOVE_MAX_SPEED, p.vx));
          p.facing = dir > 0 ? 1 : -1;
        } else if (p.onGround) {
          if (Math.abs(p.vx) <= FRICTION * dt) p.vx = 0;
          else p.vx -= Math.sign(p.vx) * FRICTION * dt;
        } else {
          p.vx *= 0.985;
        }

        // Coyote & Jump Buffer
        if (p.onGround) p.coyoteTimer = COYOTE_TIME;
        else p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);

        if (inputRef.current.jumpJustPressed) {
          p.jumpBufferTimer = JUMP_BUFFER_TIME;
          inputRef.current.jumpJustPressed = false;
        } else {
          p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
        }

        if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
          p.vy = JUMP_VY;
          p.onGround = false;
          p.coyoteTimer = 0;
          p.jumpBufferTimer = 0;
          p.squashX = 0.78;
          p.squashY = 1.26;
          soundFx.jump(soundEnabledRef.current);
          spawnBurst(p.x + p.w / 2, p.y + p.h, 5, ['#E2E8F0', '#FFFFFF'], 'circle', 95);
        }

        // Gentle variable jump height so even a quick tap comfortably reaches blocks
        if (!inputRef.current.jumpHeld && p.vy < -420) {
          p.vy += GRAVITY * 0.35 * dt;
        }

        // Apply horizontal velocity + world bounds
        const prevBottom = p.y + p.h;
        p.x += p.vx * dt;
        if (p.x < 18) {
          p.x = 18;
          p.vx = 0;
        }
        if (p.x + p.w > w.worldWidth - 18) {
          p.x = w.worldWidth - 18 - p.w;
          p.vx = 0;
        }

        // Side collision against low stepping platforms
        for (const plat of w.platforms) {
          if (p.y + p.h > plat.y + 8 && p.y < plat.y + plat.h) {
            if (p.x + p.w > plat.x && p.x < plat.x + plat.w) {
              if (p.vx > 0 && p.x + p.w - p.vx * dt <= plat.x + 8) {
                p.x = plat.x - p.w;
                p.vx = 0;
              } else if (p.vx < 0 && p.x - p.vx * dt >= plat.x + plat.w - 8) {
                p.x = plat.x + plat.w;
                p.vx = 0;
              }
            }
          }
        }

        // Apply gravity & vertical position
        const prevTop = p.y;
        p.vy += GRAVITY * dt;
        p.y += p.vy * dt;

        const wasOnGround = p.onGround;
        p.onGround = false;

        // Ground collision
        if (p.y + p.h >= GROUND_Y) {
          p.y = GROUND_Y - p.h;
          if (!wasOnGround && p.vy > 220) {
            p.squashX = 1.24;
            p.squashY = 0.78;
          }
          p.vy = 0;
          p.onGround = true;
        }

        // Top collision with stepping platforms
        if (p.vy >= 0) {
          for (const plat of w.platforms) {
            if (p.x + p.w > plat.x + 6 && p.x < plat.x + plat.w - 6) {
              if (prevBottom <= plat.y + 12 && p.y + p.h >= plat.y) {
                p.y = plat.y - p.h;
                if (!wasOnGround && p.vy > 200) {
                  p.squashX = 1.2;
                  p.squashY = 0.82;
                }
                p.vy = 0;
                p.onGround = true;
              }
            }
          }
        }

        // Letter block collisions (classic Mario head-bump + stand-on-top!)
        if (w.transitionAction === 'none') {
          for (const b of w.blocks) {
            const by = b.baseY + b.bumpOffset;
            const horizOverlap = p.x + p.w > b.x + 6 && p.x < b.x + b.w - 6;

            if (horizOverlap && p.vy < 0 && prevTop >= by + b.h - 20 && p.y <= by + b.h) {
              // HEAD BUMP!
              p.y = by + b.h;
              p.vy = 140;
              b.bumpVel = -260;

              if (b.state === 'done') {
                soundFx.bump(soundEnabledRef.current);
              } else {
                const targetChar = w.puzzle.word[w.letterPos];
                if (b.char === targetChar) {
                  // CORRECT LETTER!
                  b.state = 'done';
                  w.letterPos += 1;
                  w.streak += 1;
                  w.maxStreak = Math.max(w.maxStreak, w.streak);
                  const pts = w.streak >= 3 ? 20 : 10;
                  w.score += pts;
                  w.masteredHits.push(b.char);
                  p.happyTimer = 0.55;

                  setLetterPos(w.letterPos);
                  setStreak(w.streak);
                  setMaxStreak(w.maxStreak);
                  setScore(w.score);

                  soundFx.correct(soundEnabledRef.current, w.streak);
                  speakEnglish(b.char, 0.95);
                  spawnBurst(
                    b.x + b.w / 2,
                    by,
                    16,
                    ['#FDE047', '#34D399', '#FFFFFF', '#F59E0B'],
                    'star',
                    260
                  );
                  addFloater(b.x + b.w / 2, by - 14, `+${pts}`, '#FDE047');

                  // Check if whole word completed!
                  if (w.letterPos >= w.puzzle.word.length) {
                    w.wordsCompleted += 1;
                    w.score += 30;
                    setWordsCompleted(w.wordsCompleted);
                    setScore(w.score);
                    soundFx.levelClear(soundEnabledRef.current);
                    spawnBurst(
                      p.x + p.w / 2,
                      by - 20,
                      28,
                      ['#FDE047', '#34D399', '#60A5FA', '#FB7185', '#FFFFFF'],
                      'rect',
                      320
                    );
                    addFloater(b.x + b.w / 2, by - 46, `${w.puzzle.word}! +30`, '#34D399');
                    setTimeout(() => speakEnglish(w.puzzle.word, 0.88), 320);

                    if (w.wordsCompleted >= WORDS_PER_RUN) {
                      showBanner('win', `ممتاز! أكملت جميع كلمات التحدي`, 1600);
                      w.transitionTimer = 1.65;
                      w.transitionAction = 'summary';
                    } else {
                      showBanner('win', `رائع! أكملت كلمة ${w.puzzle.word} — المرحلة التالية`, 1550);
                      w.transitionTimer = 1.55;
                      w.transitionAction = 'next_word';
                    }
                  } else {
                    showBanner('ok', `إجابة صحيحة: ${b.char}`, 850);
                  }
                } else if (p.invincibleTimer <= 0) {
                  // WRONG LETTER!
                  b.state = 'wrong';
                  b.shakeTimer = 0.55;
                  w.streak = 0;
                  w.lives = Math.max(0, w.lives - 1);
                  w.cameraShake = 9;
                  p.invincibleTimer = 1.05;
                  p.hurtTimer = 0.45;
                  p.vx = p.facing * -140;

                  setStreak(0);
                  setLives(w.lives);
                  setHudShake(true);
                  setTimeout(() => setHudShake(false), 380);

                  spawnBurst(b.x + b.w / 2, by + b.h, 10, ['#FB7185', '#E11D48', '#FECDD3'], 'circle', 160);
                  addFloater(b.x + b.w / 2, by - 12, `✗ ${b.char}`, '#FB7185');

                  if (w.lives <= 0) {
                    soundFx.gameOver(soundEnabledRef.current);
                    showBanner('bad', `انتهت المحاولات — الكلمة كانت ${w.puzzle.word}`, 1600);
                    w.transitionTimer = 1.45;
                    w.transitionAction = 'gameover';
                  } else {
                    soundFx.wrong(soundEnabledRef.current);
                    showBanner(
                      'bad',
                      difficultyRef.current === 'normal'
                        ? `خطأ! نبحث عن الحرف ${targetChar}`
                        : `خطأ! جرّب حرفاً آخر`,
                      1100
                    );
                  }
                } else {
                  soundFx.bump(soundEnabledRef.current);
                }
              }
            } else if (horizOverlap && p.vy >= 0 && prevBottom <= by + 14 && p.y + p.h >= by) {
              // Stand cleanly on top of letter block
              p.y = by - p.h;
              if (!wasOnGround && p.vy > 200) {
                p.squashX = 1.18;
                p.squashY = 0.84;
              }
              p.vy = 0;
              p.onGround = true;
            }
          }
        }

        // Collect bonus coins
        for (const coin of w.coins) {
          if (coin.collected) continue;
          const cy = coin.y + Math.sin(w.time * 4 + coin.phase) * 5;
          const dx = p.x + p.w / 2 - coin.x;
          const dy = p.y + p.h / 2 - cy;
          if (dx * dx + dy * dy < 34 * 34) {
            coin.collected = true;
            w.score += 5;
            setScore(w.score);
            soundFx.coin(soundEnabledRef.current);
            spawnBurst(coin.x, cy, 7, ['#FDE047', '#F59E0B', '#FFFFFF'], 'circle', 130);
            addFloater(coin.x, cy - 10, '+5', '#FDE047');
          }
        }

        // Run cycle animation
        if (Math.abs(p.vx) > 20 && p.onGround) {
          p.runCycle += dt * (Math.abs(p.vx) / 28);
        } else {
          p.runCycle = 0;
        }
      } else {
        // Gentle idle breathing on title / summary screens
        p.runCycle = 0;
      }

      // Recover squash & stretch smoothly
      p.squashX += (1 - p.squashX) * Math.min(1, dt * 14);
      p.squashY += (1 - p.squashY) * Math.min(1, dt * 14);

      // Update dynamic scarf trail
      const scarfAnchorX = p.x + p.w / 2 - p.facing * 8;
      const scarfAnchorY = p.y + 28;
      p.scarfTrail.unshift({ x: scarfAnchorX, y: scarfAnchorY });
      if (p.scarfTrail.length > 6) p.scarfTrail.pop();

      // Smooth camera follow
      const targetCam = Math.max(
        0,
        Math.min(w.worldWidth - w.viewWidth, p.x + p.w / 2 - w.viewWidth * 0.44)
      );
      w.cameraX += (targetCam - w.cameraX) * Math.min(1, dt * 7.5);

      // ================== RENDER ==================
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const scale = canvas.height / LOGICAL_H;
      const viewW = w.viewWidth;
      const biome = BIOMES[w.biomeIdx];

      ctx.save();
      ctx.setTransform(scale, 0, 0, scale, 0, 0);

      // Screen shake offset
      const shakeX = w.cameraShake > 0 ? (Math.random() - 0.5) * w.cameraShake * 2 : 0;
      const shakeY = w.cameraShake > 0 ? (Math.random() - 0.5) * w.cameraShake * 1.5 : 0;
      ctx.translate(shakeX, shakeY);

      // 1. Sky gradient
      const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
      skyGrad.addColorStop(0, biome.skyTop);
      skyGrad.addColorStop(1, biome.skyBottom);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(-20, -20, viewW + 40, LOGICAL_H + 40);

      // Subtle sun / moon glow
      ctx.fillStyle = w.biomeIdx === 3 ? 'rgba(254, 240, 138, 0.92)' : 'rgba(255, 251, 235, 0.72)';
      ctx.beginPath();
      ctx.arc(viewW - 110, 92, w.biomeIdx === 3 ? 28 : 42, 0, Math.PI * 2);
      ctx.fill();

      // Twinkling stars in Champion Peak biome
      if (w.biomeIdx === 3) {
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        for (let i = 0; i < 18; i++) {
          const sx = ((i * 97 - w.cameraX * 0.08) % viewW + viewW) % viewW;
          const sy = 26 + ((i * 53) % 180);
          const sr = 1.4 + Math.sin(w.time * 3 + i) * 0.7;
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 2. Parallax Clouds
      ctx.fillStyle = biome.cloudTint;
      for (const c of w.clouds) {
        const cx = c.x - w.cameraX * 0.22;
        if (cx < -160 || cx > viewW + 160) continue;
        ctx.save();
        ctx.translate(cx, c.y);
        ctx.scale(c.scale, c.scale);
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.arc(24, -8, 26, 0, Math.PI * 2);
        ctx.arc(52, 0, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 3. Far Parallax Hills
      ctx.fillStyle = biome.hillFar;
      const hillStepFar = 280;
      const farOffset = -(w.cameraX * 0.28) % hillStepFar;
      for (let x = farOffset - hillStepFar; x < viewW + hillStepFar; x += hillStepFar) {
        ctx.beginPath();
        ctx.arc(x + 140, GROUND_Y + 45, 165, Math.PI, 0);
        ctx.fill();
      }

      // 4. Near Parallax Hills & Decorative Pines
      ctx.fillStyle = biome.hillNear;
      const hillStepNear = 210;
      const nearOffset = -(w.cameraX * 0.5) % hillStepNear;
      for (let x = nearOffset - hillStepNear; x < viewW + hillStepNear; x += hillStepNear) {
        ctx.beginPath();
        ctx.arc(x + 105, GROUND_Y + 40, 118, Math.PI, 0);
        ctx.fill();
      }

      // World-space transform
      ctx.save();
      ctx.translate(-w.cameraX, 0);

      // 5. Crisp Brick & Grass Ground
      ctx.fillStyle = biome.groundDeep;
      ctx.fillRect(-40, GROUND_Y, w.worldWidth + 80, LOGICAL_H - GROUND_Y + 40);

      // Ground brick pattern
      ctx.fillStyle = biome.groundMid;
      const tileW = 54;
      for (let x = -tileW; x < w.worldWidth + tileW; x += tileW) {
        drawRoundedRect(ctx, x + 2, GROUND_Y + 22, tileW - 4, 28, 4);
        ctx.fill();
        drawRoundedRect(ctx, x + 26, GROUND_Y + 56, tileW - 4, 28, 4);
        ctx.fill();
      }

      // Grass cap strip
      ctx.fillStyle = biome.groundTop;
      ctx.fillRect(-40, GROUND_Y, w.worldWidth + 80, 18);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(-40, GROUND_Y, w.worldWidth + 80, 4);

      // Small grass tufts along the ground
      ctx.fillStyle = biome.groundTop;
      for (let x = 36; x < w.worldWidth; x += 118) {
        ctx.beginPath();
        ctx.arc(x, GROUND_Y, 7, Math.PI, 0);
        ctx.arc(x + 10, GROUND_Y, 9, Math.PI, 0);
        ctx.arc(x + 20, GROUND_Y, 6, Math.PI, 0);
        ctx.fill();
      }

      // 6. Stepping Platforms
      for (const plat of w.platforms) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
        ctx.fillRect(plat.x + 4, plat.y + 4, plat.w, plat.h);

        ctx.fillStyle = '#92400E';
        drawRoundedRect(ctx, plat.x, plat.y, plat.w, plat.h, 8);
        ctx.fill();

        ctx.strokeStyle = '#451A03';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Top grass cap
        ctx.fillStyle = biome.groundTop;
        drawRoundedRect(ctx, plat.x, plat.y, plat.w, 16, 6);
        ctx.fill();
      }

      // 7. Bonus Coins
      for (const coin of w.coins) {
        if (coin.collected) continue;
        const cy = coin.y + Math.sin(w.time * 4 + coin.phase) * 5;
        const spin = 0.55 + Math.abs(Math.cos(w.time * 3.5 + coin.phase)) * 0.45;
        ctx.save();
        ctx.translate(coin.x, cy);
        ctx.scale(spin, 1);
        ctx.fillStyle = '#F59E0B';
        ctx.strokeStyle = '#92400E';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 8. Mario-Style Floating Letter Blocks!
      for (const b of w.blocks) {
        const bob = b.state === 'idle' ? Math.sin(w.time * 3 + b.bobPhase) * 3.2 : 0;
        const shake = b.shakeTimer > 0 ? Math.sin(b.shakeTimer * 48) * 6 : 0;
        const bx = b.x + shake;
        const by = b.baseY + b.bumpOffset + bob;

        // Soft drop shadow
        ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
        drawRoundedRect(ctx, bx + 3, by + 5, b.w, b.h, 12);
        ctx.fill();

        // Block fill
        if (b.state === 'done') {
          ctx.fillStyle = '#059669';
        } else if (b.state === 'wrong') {
          ctx.fillStyle = '#E11D48';
        } else {
          ctx.fillStyle = biome.blockBase;
        }
        drawRoundedRect(ctx, bx, by, b.w, b.h, 12);
        ctx.fill();

        // Inner bevel top highlight
        if (b.state === 'idle') {
          ctx.fillStyle = biome.blockHighlight;
          drawRoundedRect(ctx, bx + 5, by + 5, b.w - 10, 10, 5);
          ctx.fill();
        }

        // Bold crisp border
        ctx.strokeStyle =
          b.state === 'done'
            ? '#064E3B'
            : b.state === 'wrong'
            ? '#881337'
            : biome.blockShadow;
        ctx.lineWidth = 3.5;
        drawRoundedRect(ctx, bx, by, b.w, b.h, 12);
        ctx.stroke();

        // Tiny corner rivets (classic arcade brick vibe)
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        [
          [bx + 9, by + 9],
          [bx + b.w - 9, by + 9],
          [bx + 9, by + b.h - 9],
          [bx + b.w - 9, by + b.h - 9],
        ].forEach(([rx, ry]) => {
          ctx.beginPath();
          ctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
          ctx.fill();
        });

        // Letter glyph
        ctx.font = '800 34px "Bricolage Grotesque", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = b.state === 'idle' ? '#0F172A' : '#FFFFFF';
        ctx.fillText(b.state === 'done' ? '✓' : b.char, bx + b.w / 2, by + b.h / 2 + 2);
      }

      // 9. Expressive Explorer Hero Sprite!
      const blinkSkip = p.invincibleTimer > 0 && Math.floor(p.invincibleTimer * 14) % 2 === 0;
      if (!blinkSkip) {
        // Dynamic trailing red scarf
        if (p.scarfTrail.length > 1) {
          ctx.strokeStyle = '#E11D48';
          ctx.lineWidth = 7;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          p.scarfTrail.forEach((pt, idx) => {
            const ox = pt.x - idx * p.facing * 4;
            const oy = pt.y + Math.sin(w.time * 12 + idx) * 2;
            if (idx === 0) ctx.moveTo(ox, oy);
            else ctx.lineTo(ox, oy);
          });
          ctx.stroke();
        }

        const cx = p.x + p.w / 2;
        const bottomY = p.y + p.h;
        ctx.save();
        ctx.translate(cx, bottomY);
        ctx.scale(p.facing * p.squashX, p.squashY);

        // Ground shadow when near ground
        const distFromGround = Math.max(0, GROUND_Y - bottomY);
        if (distFromGround < 140) {
          ctx.fillStyle = `rgba(15, 23, 42, ${0.22 * (1 - distFromGround / 140)})`;
          ctx.beginPath();
          ctx.ellipse(0, distFromGround, 22, 6, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Animated legs
        const legSwing = p.onGround ? Math.sin(p.runCycle) * 10 : 8;
        ctx.fillStyle = '#1E293B';
        // Back leg
        drawRoundedRect(ctx, -10 - legSwing * 0.6, -18, 10, 18, 5);
        ctx.fill();
        // Front leg
        drawRoundedRect(ctx, 1 + legSwing * 0.6, -18, 10, 18, 5);
        ctx.fill();
        // Sneakers
        ctx.fillStyle = '#FFFFFF';
        drawRoundedRect(ctx, -10 - legSwing * 0.6, -7, 13, 7, 3);
        ctx.fill();
        drawRoundedRect(ctx, 1 + legSwing * 0.6, -7, 13, 7, 3);
        ctx.fill();

        // Backpack
        ctx.fillStyle = '#D97706';
        drawRoundedRect(ctx, -20, -40, 12, 22, 5);
        ctx.fill();
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Torso jacket (crisp royal blue hero tunic)
        ctx.fillStyle = p.hurtTimer > 0 ? '#E11D48' : '#2563EB';
        drawRoundedRect(ctx, -14, -40, 28, 25, 8);
        ctx.fill();
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Chest emblem stripe
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(4, -29, 4, 0, Math.PI * 2);
        ctx.fill();

        // Arm (raised joyfully during jump or correct hit!)
        const armAngle = !p.onGround || p.happyTimer > 0 ? -1.1 : Math.sin(p.runCycle) * 0.45;
        ctx.save();
        ctx.translate(6, -34);
        ctx.rotate(armAngle);
        ctx.fillStyle = '#FDBA74';
        drawRoundedRect(ctx, -3, 0, 8, 14, 4);
        ctx.fill();
        ctx.restore();

        // Head
        ctx.fillStyle = '#FED7AA';
        ctx.beginPath();
        ctx.arc(0, -48, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Expressive eye
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.ellipse(6, -49, 2.5, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(7, -50.2, 1, 0, Math.PI * 2);
        ctx.fill();

        // Smile
        ctx.strokeStyle = '#9A3412';
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (p.hurtTimer > 0) {
          ctx.arc(6, -42, 3, Math.PI, 0);
        } else {
          ctx.arc(5, -45, 3.8, 0.1, Math.PI * 0.85);
        }
        ctx.stroke();

        // Heroic Adventure Cap (Red with bright brim!)
        ctx.fillStyle = '#E11D48';
        ctx.beginPath();
        ctx.arc(0, -52, 14.5, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Cap visor brim pointing forward
        ctx.fillStyle = '#BE123C';
        drawRoundedRect(ctx, 2, -55, 17, 6, 3);
        ctx.fill();
        ctx.stroke();

        ctx.restore();
      }

      // 10. Particles
      for (const pt of w.particles) {
        const alpha = 1 - pt.life / pt.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(pt.x, pt.y);
        ctx.fillStyle = pt.color;
        if (pt.shape === 'star') {
          drawStarShape(ctx, 0, 0, pt.size, pt.size * 0.45);
          ctx.fill();
        } else if (pt.shape === 'rect') {
          ctx.rotate(pt.life * 8);
          ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size * 0.7);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, pt.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 11. Floating Score Text
      for (const ft of w.floaters) {
        const alpha = 1 - ft.life / ft.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = '800 22px "Bricolage Grotesque", sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.75)';
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }

      ctx.restore(); // end world-space

      // Off-screen target hint arrow (if player's needed letter is outside current camera view)
      if (gameStateRef.current === 'PLAYING' && w.transitionAction === 'none') {
        const targetChar = w.puzzle.word[w.letterPos];
        const targetBlock = w.blocks.find((b) => b.state === 'idle' && b.char === targetChar);
        if (targetBlock) {
          const screenX = targetBlock.x + targetBlock.w / 2 - w.cameraX;
          if (screenX < 20) {
            drawOffscreenIndicator(ctx, 32, 210, 'left');
          } else if (screenX > viewW - 20) {
            drawOffscreenIndicator(ctx, viewW - 32, 210, 'right');
          }
        }
      }

      ctx.restore(); // end logical scale

      // Keep canvas crisp on resize/dpi
      void dpr;
      rafId = requestAnimationFrame(step);
    }

    function drawOffscreenIndicator(
      c: CanvasRenderingContext2D,
      x: number,
      y: number,
      dir: 'left' | 'right'
    ) {
      const pulse = Math.sin(worldRef.current.time * 6) * 4;
      const px = x + (dir === 'right' ? pulse : -pulse);
      c.save();
      c.fillStyle = 'rgba(15, 23, 42, 0.78)';
      c.beginPath();
      c.arc(px, y, 20, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#FDE047';
      c.beginPath();
      if (dir === 'right') {
        c.moveTo(px - 4, y - 8);
        c.lineTo(px + 8, y);
        c.lineTo(px - 4, y + 8);
      } else {
        c.moveTo(px + 4, y - 8);
        c.lineTo(px - 8, y);
        c.lineTo(px + 4, y + 8);
      }
      c.closePath();
      c.fill();
      c.restore();
    }

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [buildLevel, onRecordResult, pickNextPuzzle, showBanner]);

  const targetNextLetter = currentPuzzle.word[letterPos] ?? '';
  const biomeName = BIOMES[wordIndex % BIOMES.length].nameAr;

  return (
    <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-slate-950 select-none">
      {/* Slim Top Arcade HUD */}
      <header className="z-20 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-white/15 bg-slate-900/95 px-3 sm:px-6 text-white">
        {/* Zone 1: Wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <span className="font-en text-lg font-extrabold tracking-tight text-white whitespace-nowrap">
            ABC Quest
          </span>
          <span className="hidden sm:inline text-xs font-medium text-slate-400 whitespace-nowrap">
            {biomeName}
          </span>
        </div>

        {/* Zone 2: Live Score / Streak / Lives */}
        <motion.div
          animate={hudShake ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }}
          transition={{ duration: 0.35 }}
          className="flex items-center gap-4 sm:gap-6 text-sm font-bold"
        >
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <Star className="h-4 w-4 fill-[#F59E0B] text-[#F59E0B]" aria-hidden="true" />
            <span className="font-mono text-base tabular-nums">{score}</span>
          </div>

          <div className="hidden sm:flex items-center gap-1 whitespace-nowrap text-amber-300">
            <Zap className="h-4 w-4" aria-hidden="true" />
            <span className="font-mono tabular-nums">×{streak}</span>
          </div>

          <div className="flex items-center gap-1 whitespace-nowrap" aria-label={`الأرواح ${lives} من ${MAX_LIVES}`}>
            {[0, 1, 2].map((idx) => (
              <Heart
                key={idx}
                className={`h-4 w-4 transition-transform ${
                  idx < lives
                    ? 'fill-[#FB7185] text-[#FB7185] scale-100'
                    : 'fill-slate-700 text-slate-600 scale-90'
                }`}
                aria-hidden="true"
              />
            ))}
          </div>
        </motion.div>

        {/* Zone 3: Guide + Sound */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenAlphabet}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white/10 px-3 text-xs font-bold text-white transition-colors hover:bg-white/20 cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">دليل الحروف</span>
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'كتم الصوت' : 'تشغيل الصوت'}
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white transition-colors hover:bg-white/20 cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-sky-300" aria-hidden="true" />
            ) : (
              <VolumeX className="h-4 w-4 text-slate-400" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {/* Main Full-Viewport Canvas Stage */}
      <div ref={containerRef} className="relative flex-1 min-h-0 w-full overflow-hidden">
        <canvas
          ref={canvasRef}
          className="block h-full w-full"
          aria-label="لعبة ماريو التعليمية لاختيار الحروف الإنجليزية"
        />

        {/* Floating Top Word Board (Visible during active play!) */}
        {gameState === 'PLAYING' && (
          <div className="pointer-events-none absolute top-2.5 left-0 right-0 z-10 flex flex-col items-center px-2.5">
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2.5 rounded-2xl border-2 border-slate-900/15 bg-white/95 px-3.5 py-2 shadow-xl shadow-slate-950/20 backdrop-blur-sm sm:gap-4 sm:px-5 sm:py-2.5">
              {/* Arabic Clue + Stage */}
              <div className="text-right">
                <p className="text-[11px] font-bold text-slate-500">
                  كلمة <span className="font-mono tabular-nums">{wordIndex + 1}</span> / {WORDS_PER_RUN}
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  <span>{currentPuzzle.categoryAr}</span>
                </p>
                <p className="text-xs font-extrabold text-slate-900 sm:text-sm">
                  {currentPuzzle.clueAr}
                </p>
              </div>

              {/* Target English Word Letter Slots (LTR!) */}
              <div dir="ltr" className="flex items-center gap-1.5">
                {currentPuzzle.word.split('').map((ch, idx) => {
                  const collected = idx < letterPos;
                  const isCurrent = idx === letterPos;
                  const showHintLetter = difficulty === 'normal' || collected;

                  return (
                    <motion.div
                      key={`${currentPuzzle.word}-${idx}`}
                      animate={isCurrent ? { scale: [1, 1.08, 1] } : { scale: 1 }}
                      transition={isCurrent ? { repeat: Infinity, duration: 1.25 } : { duration: 0.2 }}
                      className={`font-en flex h-9 w-8 items-center justify-center rounded-xl border-2 text-base font-extrabold sm:h-11 sm:w-10 sm:text-xl ${
                        collected
                          ? 'border-[#059669] bg-[#059669] text-white'
                          : isCurrent
                          ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8] shadow-sm shadow-[#2563EB]/25'
                          : 'border-slate-200 bg-slate-100 text-slate-400'
                      }`}
                    >
                      {showHintLetter ? ch : '?'}
                    </motion.div>
                  );
                })}
              </div>

              {/* Audio Pronounce Button */}
              <button
                type="button"
                onClick={() => {
                  soundFx.unlock();
                  speakEnglish(
                    targetNextLetter && difficulty === 'normal'
                      ? `${currentPuzzle.word}. Next letter: ${targetNextLetter}`
                      : currentPuzzle.word,
                    0.85
                  );
                }}
                aria-label="استمع للكلمة"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2563EB] text-white transition-transform hover:bg-[#1D4ED8] active:scale-95 cursor-pointer shrink-0 sm:h-10 sm:w-10"
              >
                <Volume2 className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
              </button>
            </div>

            {/* Instant Feedback Toast */}
            <AnimatePresence mode="wait">
              {statusBanner && (
                <motion.div
                  key={statusBanner.text}
                  initial={{ opacity: 0, y: -8, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16 }}
                  className={`mt-2 rounded-xl px-4 py-1.5 text-xs font-extrabold shadow-md sm:text-sm ${
                    statusBanner.type === 'win'
                      ? 'bg-[#059669] text-white'
                      : statusBanner.type === 'ok'
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-[#E11D48] text-white'
                  }`}
                >
                  {statusBanner.text}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* TITLE SCREEN OVERLAY (floats cleanly over live animated Mario world!) */}
        <AnimatePresence>
          {gameState === 'TITLE_MENU' && (
            <motion.div
              key="title-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/30 p-4 backdrop-blur-[1px]"
            >
              <motion.div
                initial={{ opacity: 0, y: 20, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                className="w-full max-w-[460px] rounded-3xl border-2 border-slate-900/10 bg-white/95 p-6 text-center shadow-2xl sm:p-8"
              >
                <p className="text-xs font-bold text-[#2563EB]">
                  أفضل نتيجة: <span className="font-mono tabular-nums">{bestScore}</span>
                  <span aria-hidden="true" className="mx-2 text-slate-300">·</span>
                  النجوم: <span className="font-mono tabular-nums">{totalStars}</span>
                  <span aria-hidden="true" className="mx-2 text-slate-300">·</span>
                  حروف متقنة: <span className="font-mono tabular-nums">{masteredCount}/26</span>
                </p>

                <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                  اقفز والتقط الحرف
                </h1>
                <p className="mt-2.5 text-sm leading-6 text-slate-600 sm:text-base">
                  انظر إلى الكلمة أعلى الشاشة، حرّك البطل واقفز لتصطدم بمكعب الحرف الصحيح وتجمع النجوم!
                </p>

                {/* Mode selector */}
                <div className="mt-5 flex items-center justify-center gap-1 rounded-xl bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setDifficulty('normal')}
                    className={`flex-1 rounded-lg px-3 py-2 text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      difficulty === 'normal'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    وضع التعلّم
                  </button>
                  <button
                    type="button"
                    onClick={() => setDifficulty('pro')}
                    className={`flex-1 rounded-lg px-3 py-2 text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      difficulty === 'pro'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    تحدّي الذاكرة
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => startGame(difficulty)}
                  className="mt-6 inline-flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#2563EB] px-6 py-3.5 text-lg font-extrabold text-white shadow-lg shadow-[#2563EB]/30 transition-all hover:bg-[#1D4ED8] active:scale-[0.98] cursor-pointer"
                >
                  <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                  <span>ابدأ المغامرة</span>
                </button>

                <p className="mt-4 text-xs font-medium text-slate-500">
                  التحكم: الأسهم أو أزرار الشاشة للحركة · Space أو زر القفز للأعلى
                </p>
              </motion.div>
            </motion.div>
          )}

          {/* ROUND SUMMARY / GAME OVER OVERLAY */}
          {(gameState === 'ROUND_SUMMARY' || gameState === 'GAME_OVER') && (
            <motion.div
              key="end-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.92, y: 16 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className="w-full max-w-[430px] rounded-3xl border border-slate-200 bg-white p-7 text-center shadow-2xl"
              >
                <div className="flex items-center justify-center gap-2">
                  {[1, 2, 3].map((n) => {
                    const earned =
                      gameState === 'ROUND_SUMMARY'
                        ? lives === MAX_LIVES
                          ? 3
                          : 2
                        : wordsCompleted >= 1
                        ? 1
                        : 0;
                    return (
                      <Star
                        key={n}
                        className={`h-9 w-9 ${
                          n <= earned ? 'fill-[#F59E0B] text-[#D97706]' : 'text-slate-200'
                        }`}
                        aria-hidden="true"
                      />
                    );
                  })}
                </div>

                <h2 className="mt-4 text-3xl font-extrabold text-slate-900">
                  {gameState === 'ROUND_SUMMARY' ? 'فوز رائع!' : 'انتهت المحاولات'}
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  {gameState === 'ROUND_SUMMARY'
                    ? 'جمعت جميع الكلمات بنجاح وقفزت باحترافية!'
                    : 'أداء جميل — جرّب جولة جديدة وحقق رقماً أعلى!'}
                </p>

                <div className="mt-6 grid grid-cols-3 gap-3 border-y border-slate-200 py-4">
                  <div>
                    <p className="text-xs text-slate-500">النقاط</p>
                    <p className="font-mono mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                      {score}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">الكلمات</p>
                    <p className="font-mono mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                      {wordsCompleted}/{WORDS_PER_RUN}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">أطول سلسلة</p>
                    <p className="font-mono mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                      {maxStreak}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => startGame(difficulty)}
                  className="mt-6 inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2563EB] px-6 py-3 text-base font-extrabold text-white transition-colors hover:bg-[#1D4ED8] active:scale-[0.98] cursor-pointer"
                >
                  <RotateCcw className="h-5 w-5" aria-hidden="true" />
                  <span>العب مرة أخرى</span>
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Big Tactile On-Screen Arcade Direction & Jump Controls */}
        {gameState === 'PLAYING' && (
          <div
            dir="ltr"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-end justify-between p-4 sm:p-6"
          >
            {/* Left / Right Directional Pad */}
            <div className="pointer-events-auto flex items-center gap-3">
              <button
                type="button"
                aria-label="تحرك لليسار"
                onPointerDown={(e) => {
                  e.preventDefault();
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {}
                  setMoveDir('left', true);
                }}
                onPointerUp={() => setMoveDir('left', false)}
                onPointerCancel={() => setMoveDir('left', false)}
                className={`flex h-16 w-16 touch-none items-center justify-center rounded-2xl border-2 text-white shadow-lg transition-transform sm:h-[72px] sm:w-[72px] cursor-pointer ${
                  activeControl.left
                    ? 'scale-95 border-white bg-[#2563EB]'
                    : 'border-white/50 bg-slate-900/75 hover:bg-slate-900/90'
                }`}
              >
                <ArrowLeft className="h-8 w-8" aria-hidden="true" />
              </button>

              <button
                type="button"
                aria-label="تحرك لليمين"
                onPointerDown={(e) => {
                  e.preventDefault();
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {}
                  setMoveDir('right', true);
                }}
                onPointerUp={() => setMoveDir('right', false)}
                onPointerCancel={() => setMoveDir('right', false)}
                className={`flex h-16 w-16 touch-none items-center justify-center rounded-2xl border-2 text-white shadow-lg transition-transform sm:h-[72px] sm:w-[72px] cursor-pointer ${
                  activeControl.right
                    ? 'scale-95 border-white bg-[#2563EB]'
                    : 'border-white/50 bg-slate-900/75 hover:bg-slate-900/90'
                }`}
              >
                <ArrowRight className="h-8 w-8" aria-hidden="true" />
              </button>
            </div>

            {/* Jump Action Button */}
            <div className="pointer-events-auto">
              <button
                type="button"
                aria-label="اقفز"
                onPointerDown={(e) => {
                  e.preventDefault();
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {}
                  setJumpButton(true);
                }}
                onPointerUp={() => setJumpButton(false)}
                onPointerCancel={() => setJumpButton(false)}
                className={`flex h-[74px] w-[74px] touch-none flex-col items-center justify-center rounded-full border-2 text-white shadow-xl transition-transform sm:h-[86px] sm:w-[86px] cursor-pointer ${
                  activeControl.jump
                    ? 'scale-90 border-white bg-[#F59E0B]'
                    : 'border-white/70 bg-[#E11D48] hover:bg-[#BE123C]'
                }`}
              >
                <ArrowUp className="h-8 w-8 -mb-1" aria-hidden="true" />
                <span className="text-xs font-extrabold">اقفز</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
