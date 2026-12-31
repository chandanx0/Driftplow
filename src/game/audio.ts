/**
 * Crisp procedural Web Audio synthesizer for Driftplow.
 * Synthesizes snow scraping, drift fizz, engine purr, pentatonic combo chimes,
 * cozy bell pickups, soft bumps, upgrade clicks, and block-clear fanfares.
 */

const PENTATONIC_HZ = [
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0,  // A5
  1046.5, // C6
  1174.66,// D6
  1318.51,// E6
];

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private scrapeFilter: BiquadFilterNode | null = null;
  private scrapeGain: GainNode | null = null;
  private driftFilter: BiquadFilterNode | null = null;
  private driftGain: GainNode | null = null;
  private muted = false;
  private initialized = false;
  private lastTickSecond = -1;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (!this.initialized && this.ctx) {
      this.setupContinuousVoices();
      this.initialized = true;
    }
  }

  private setupContinuousVoices(): void {
    const ctx = this.ctx;
    if (!ctx) return;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.42;
    this.masterGain.connect(ctx.destination);

    // Create a 2-second filtered noise buffer for crisp snow scraping & drift fizz
    const sampleRate = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, sampleRate * 2, sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      // Soft pink-ish blend for fluffy snow crunch
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.28) * 1.4));
    }

    // Engine cozy purr
    const engineOsc = ctx.createOscillator();
    engineOsc.type = 'triangle';
    engineOsc.frequency.value = 54;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 180;
    const engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(this.masterGain);
    engineOsc.start();
    this.engineOsc = engineOsc;
    this.engineGain = engineGain;

    // Snow scrape noise loop
    const scrapeSrc = ctx.createBufferSource();
    scrapeSrc.buffer = buffer;
    scrapeSrc.loop = true;
    const scrapeFilter = ctx.createBiquadFilter();
    scrapeFilter.type = 'bandpass';
    scrapeFilter.frequency.value = 950;
    scrapeFilter.Q.value = 0.9;
    const scrapeGain = ctx.createGain();
    scrapeGain.gain.value = 0;
    scrapeSrc.connect(scrapeFilter);
    scrapeFilter.connect(scrapeGain);
    scrapeGain.connect(this.masterGain);
    scrapeSrc.start();
    this.scrapeFilter = scrapeFilter;
    this.scrapeGain = scrapeGain;

    // Drift icy slide fizz
    const driftSrc = ctx.createBufferSource();
    driftSrc.buffer = buffer;
    driftSrc.loop = true;
    const driftFilter = ctx.createBiquadFilter();
    driftFilter.type = 'highpass';
    driftFilter.frequency.value = 2100;
    const driftGain = ctx.createGain();
    driftGain.gain.value = 0;
    driftSrc.connect(driftFilter);
    driftFilter.connect(driftGain);
    driftGain.connect(this.masterGain);
    driftSrc.start();
    this.driftFilter = driftFilter;
    this.driftGain = driftGain;
  }

  public updateLoops(active: boolean, speedRatio: number, snowIntensity: number, isDrifting: boolean): void {
    if (!this.ctx || !this.engineGain || !this.engineOsc || !this.scrapeGain || !this.scrapeFilter || !this.driftGain || !this.driftFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.scrapeGain.gain.setTargetAtTime(0, now, 0.06);
      this.driftGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    const s = Math.max(0, Math.min(1, speedRatio));
    this.engineOsc.frequency.setTargetAtTime(52 + s * 68, now, 0.07);
    this.engineGain.gain.setTargetAtTime(0.06 + s * 0.08, now, 0.07);

    const snowLevel = Math.max(0, Math.min(1, snowIntensity));
    this.scrapeFilter.frequency.setTargetAtTime(680 + s * 900 + snowLevel * 500, now, 0.05);
    this.scrapeGain.gain.setTargetAtTime(snowLevel * (0.14 + s * 0.16), now, 0.05);

    this.driftFilter.frequency.setTargetAtTime(1900 + s * 1200, now, 0.05);
    this.driftGain.gain.setTargetAtTime(isDrifting && s > 0.2 ? 0.11 + s * 0.09 : 0, now, 0.05);
  }

  public playComboTier(multiplier: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const idx = Math.max(0, Math.min(PENTATONIC_HZ.length - 1, multiplier - 1));
    const freq = PENTATONIC_HZ[idx];

    this.playBellNote(freq, now, 0.26, 0.22);
    if (multiplier >= 4) {
      this.playBellNote(freq * 1.5, now + 0.045, 0.22, 0.14);
    }
  }

  public playPickup(kind: 'cocoa' | 'bell'): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (kind === 'bell') {
      this.playBellNote(880, now, 0.3, 0.22);
      this.playBellNote(1318.51, now + 0.06, 0.36, 0.18);
    } else {
      this.playBellNote(659.25, now, 0.22, 0.2);
      this.playBellNote(987.77, now + 0.055, 0.26, 0.16);
    }
  }

  public playBump(strength = 0.6): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const clamped = Math.max(0.25, Math.min(1, strength));
    osc.frequency.setValueAtTime(135 + clamped * 40, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    gain.gain.setValueAtTime(0.26 * clamped, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playUpgrade(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Crisp latch click + joyful two-note chime
    this.playBellNote(587.33, now, 0.12, 0.16);
    this.playBellNote(880.0, now + 0.06, 0.22, 0.2);
    this.playBellNote(1174.66, now + 0.12, 0.28, 0.18);
  }

  public playVictory(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      this.playBellNote(f, now + i * 0.085, 0.45, 0.22);
    });
  }

  public playGameOver(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.playBellNote(392.0, now, 0.28, 0.18);
    this.playBellNote(349.23, now + 0.13, 0.3, 0.17);
    this.playBellNote(293.66, now + 0.26, 0.48, 0.16);
  }

  public playCountdownTick(timeRemaining: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const sec = Math.ceil(timeRemaining);
    if (sec <= 0 || sec > 10 || sec === this.lastTickSecond) return;
    this.lastTickSecond = sec;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(sec <= 3 ? 980 : 690, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.045);
    gain.gain.setValueAtTime(sec <= 3 ? 0.16 : 0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public resetCountdown(): void {
    this.lastTickSecond = -1;
  }

  private playBellNote(freq: number, startTime: number, duration: number, peak: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const harmonic = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, startTime);
    harmonic.type = 'sine';
    harmonic.frequency.setValueAtTime(freq * 2.0, startTime);

    const hGain = this.ctx.createGain();
    hGain.gain.value = 0.28;

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(peak, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    harmonic.connect(hGain);
    hGain.connect(gain);
    gain.connect(this.masterGain);

    osc.start(startTime);
    harmonic.start(startTime);
    osc.stop(startTime + duration + 0.02);
    harmonic.stop(startTime + duration + 0.02);
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.initialized = false;
  }
}
