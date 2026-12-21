type SoundKind = 'move' | 'capture' | 'check' | 'skill' | 'gameover';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

function playTone(freq: number, duration: number, type: OscillatorType = 'triangle', gainVal = 0.12, delay = 0) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(gainVal, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration);
}

export function playSound(kind: SoundKind, enabled: boolean): void {
  if (!enabled) return;
  switch (kind) {
    case 'move':
      playTone(260, 0.08, 'triangle', 0.1);
      break;
    case 'capture':
      playTone(180, 0.12, 'sawtooth', 0.12);
      playTone(120, 0.1, 'square', 0.08, 0.04);
      break;
    case 'check':
      playTone(580, 0.12, 'sine', 0.14);
      playTone(740, 0.16, 'sine', 0.14, 0.08);
      break;
    case 'skill':
      playTone(440, 0.12, 'sine', 0.12);
      playTone(660, 0.14, 'sine', 0.12, 0.07);
      playTone(880, 0.18, 'triangle', 0.14, 0.14);
      break;
    case 'gameover':
      playTone(440, 0.16, 'triangle', 0.14);
      playTone(349, 0.18, 'triangle', 0.14, 0.14);
      playTone(261, 0.3, 'triangle', 0.16, 0.28);
      break;
  }
}
