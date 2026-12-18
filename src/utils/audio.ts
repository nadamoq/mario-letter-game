let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedCtx) {
      sharedCtx = new AudioCtx();
    }
    if (sharedCtx.state === 'suspended') {
      sharedCtx.resume().catch(() => {});
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

function playTone(
  frequency: number,
  duration: number,
  type: OscillatorType = 'sine',
  volume = 0.08,
  delay = 0,
  slideTo?: number
) {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.025);
  } catch {
    // Gracefully ignore audio errors in restricted environments
  }
}

export const soundFx = {
  unlock() {
    getAudioContext();
  },
  pop(enabled: boolean) {
    if (!enabled) return;
    playTone(540, 0.07, 'triangle', 0.06, 0, 720);
  },
  jump(enabled: boolean) {
    if (!enabled) return;
    playTone(260, 0.14, 'square', 0.035, 0, 580);
    playTone(340, 0.13, 'triangle', 0.05, 0.01, 690);
  },
  bump(enabled: boolean) {
    if (!enabled) return;
    playTone(170, 0.08, 'triangle', 0.07, 0, 95);
  },
  coin(enabled: boolean) {
    if (!enabled) return;
    // Crisp arcade coin chime (B5 -> E6)
    playTone(987.77, 0.075, 'square', 0.038, 0);
    playTone(1318.51, 0.2, 'square', 0.038, 0.065);
  },
  correct(enabled: boolean, streak = 1) {
    if (!enabled) return;
    const boost = Math.min(streak - 1, 5) * 28;
    playTone(783.99 + boost, 0.08, 'square', 0.038, 0);
    playTone(1046.5 + boost, 0.08, 'square', 0.038, 0.06);
    playTone(1318.51 + boost, 0.22, 'triangle', 0.075, 0.12);
  },
  wrong(enabled: boolean) {
    if (!enabled) return;
    // Playful descending error sound
    playTone(290, 0.11, 'sawtooth', 0.045, 0, 220);
    playTone(195, 0.2, 'sawtooth', 0.048, 0.09, 130);
  },
  mastered(enabled: boolean) {
    if (!enabled) return;
    playTone(523.25, 0.1, 'triangle', 0.08, 0);
    playTone(659.25, 0.1, 'triangle', 0.08, 0.07);
    playTone(783.99, 0.12, 'triangle', 0.08, 0.14);
    playTone(1046.5, 0.25, 'sine', 0.09, 0.22);
  },
  levelClear(enabled: boolean) {
    if (!enabled) return;
    // Joyful classic platformer stage clear fanfare
    const notes = [
      { f: 523.25, d: 0.09, t: 0 },
      { f: 659.25, d: 0.09, t: 0.09 },
      { f: 783.99, d: 0.09, t: 0.18 },
      { f: 1046.5, d: 0.18, t: 0.27 },
      { f: 783.99, d: 0.1, t: 0.43 },
      { f: 1046.5, d: 0.32, t: 0.54 },
    ];
    notes.forEach((n) => {
      playTone(n.f, n.d, 'square', 0.032, n.t);
      playTone(n.f, n.d, 'triangle', 0.055, n.t);
    });
  },
  gameOver(enabled: boolean) {
    if (!enabled) return;
    const notes = [
      { f: 392.0, d: 0.18, t: 0 },
      { f: 349.23, d: 0.18, t: 0.18 },
      { f: 311.13, d: 0.22, t: 0.36 },
      { f: 261.63, d: 0.4, t: 0.56 },
    ];
    notes.forEach((n) => {
      playTone(n.f, n.d, 'sawtooth', 0.035, n.t, n.f * 0.94);
    });
  },
  fanfare(enabled: boolean) {
    this.levelClear(enabled);
  },
};

export function speakEnglish(text: string, rate = 0.9, onEnd?: () => void) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = rate;
    utterance.pitch = 1.03;

    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => v.lang === 'en-US' && /natural|samantha|google|aria|ava/i.test(v.name)) ||
      voices.find((v) => v.lang.startsWith('en-US')) ||
      voices.find((v) => v.lang.startsWith('en'));
    if (preferred) {
      utterance.voice = preferred;
    }

    if (onEnd) {
      utterance.onend = () => onEnd();
      utterance.onerror = () => onEnd();
    }
    window.speechSynthesis.speak(utterance);
  } catch {
    onEnd?.();
  }
}
