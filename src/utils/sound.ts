let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume();
  }
  return audioCtx;
}

function playTone(
  frequency: number,
  duration: number,
  type: OscillatorType = "sine",
  gainPeak = 0.08,
  startDelay = 0
): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + startDelay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(frequency, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playClickSound(muted: boolean): void {
  if (muted) return;
  playTone(520, 0.08, "triangle", 0.07, 0);
}

export function playStartSound(muted: boolean): void {
  if (muted) return;
  playTone(440, 0.09, "triangle", 0.08, 0);
  playTone(660, 0.14, "triangle", 0.08, 0.08);
}

export function playTickSound(muted: boolean): void {
  if (muted) return;
  playTone(880, 0.06, "sine", 0.055, 0);
}

export function playSuccessSound(muted: boolean): void {
  if (muted) return;
  playTone(523.25, 0.12, "triangle", 0.09, 0);
  playTone(659.25, 0.12, "triangle", 0.09, 0.09);
  playTone(783.99, 0.22, "triangle", 0.1, 0.18);
}

export function playFailSound(muted: boolean): void {
  if (muted) return;
  playTone(330, 0.14, "sawtooth", 0.04, 0);
  playTone(246.94, 0.26, "sawtooth", 0.04, 0.12);
}

export function playPerfectFanfare(muted: boolean): void {
  if (muted) return;
  playTone(523.25, 0.14, "triangle", 0.09, 0);
  playTone(659.25, 0.14, "triangle", 0.09, 0.1);
  playTone(783.99, 0.14, "triangle", 0.09, 0.2);
  playTone(1046.5, 0.38, "triangle", 0.11, 0.32);
}
