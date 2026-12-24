class SoundEngine {
  private ctx: AudioContext | null = null;
  private lastPlayed = new Map<string, number>();
  public muted = false;

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private canPlay(key: string, minGapMs: number): boolean {
    const now = performance.now();
    const prev = this.lastPlayed.get(key) ?? 0;
    if (now - prev < minGapMs) return false;
    this.lastPlayed.set(key, now);
    return true;
  }

  public unlock(): void {
    this.ensureCtx();
  }

  private tone(freq: number, endFreq: number, dur: number, type: OscillatorType, vol: number, delay = 0): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private noise(dur: number, filterFreq: number, vol: number, delay = 0): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  public click(): void {
    if (!this.canPlay('click', 40)) return;
    this.tone(540, 390, 0.05, 'triangle', 0.055);
  }

  public select(): void {
    if (!this.canPlay('select', 70)) return;
    this.tone(480, 610, 0.055, 'triangle', 0.045);
  }

  public command(): void {
    if (!this.canPlay('command', 75)) return;
    this.tone(420, 640, 0.075, 'triangle', 0.065);
  }

  public build(): void {
    if (!this.canPlay('build', 160)) return;
    this.tone(240, 130, 0.11, 'square', 0.045);
    this.tone(330, 185, 0.09, 'triangle', 0.045, 0.08);
  }

  public hammer(): void {
    if (!this.canPlay('hammer', 260)) return;
    this.tone(190, 95, 0.06, 'square', 0.022);
    this.noise(0.04, 1800, 0.02);
  }

  public arrow(): void {
    if (!this.canPlay('arrow', 100)) return;
    this.noise(0.07, 2600, 0.026);
    this.tone(860, 260, 0.055, 'sawtooth', 0.015);
  }

  public sword(): void {
    if (!this.canPlay('sword', 120)) return;
    this.noise(0.08, 3200, 0.032);
    this.tone(980, 420, 0.06, 'triangle', 0.018);
  }

  public hoof(): void {
    if (!this.canPlay('hoof', 280)) return;
    this.tone(145, 70, 0.05, 'triangle', 0.02);
    this.tone(165, 80, 0.05, 'triangle', 0.018, 0.09);
  }

  public hit(): void {
    if (!this.canPlay('hit', 95)) return;
    this.tone(180, 75, 0.055, 'square', 0.026);
  }

  public cannon(): void {
    if (!this.canPlay('cannon', 180)) return;
    this.tone(130, 38, 0.28, 'sawtooth', 0.08);
    this.noise(0.24, 340, 0.065);
  }

  public oil(): void {
    if (!this.canPlay('oil', 220)) return;
    this.noise(0.22, 950, 0.045);
    this.tone(420, 140, 0.18, 'sawtooth', 0.025);
  }

  public heal(): void {
    if (!this.canPlay('heal', 300)) return;
    this.tone(520, 780, 0.15, 'sine', 0.032);
  }

  public horn(): void {
    if (!this.canPlay('horn', 500)) return;
    this.tone(220, 224, 0.26, 'sawtooth', 0.045);
    this.tone(330, 336, 0.34, 'sawtooth', 0.048, 0.14);
  }

  public waveHorn(): void {
    if (!this.canPlay('waveHorn', 800)) return;
    this.tone(147, 144, 0.36, 'sawtooth', 0.06);
    this.tone(196, 192, 0.42, 'sawtooth', 0.055, 0.22);
    this.noise(0.18, 180, 0.04, 0.05);
  }

  public alarm(): void {
    if (!this.canPlay('alarm', 5500)) return;
    this.tone(520, 390, 0.16, 'triangle', 0.055);
    this.tone(520, 390, 0.16, 'triangle', 0.055, 0.22);
  }

  public capture(): void {
    if (!this.canPlay('capture', 450)) return;
    this.tone(440, 554, 0.15, 'triangle', 0.05);
    this.tone(659, 665, 0.24, 'triangle', 0.055, 0.12);
  }

  public ageUp(): void {
    if (!this.canPlay('ageUp', 600)) return;
    [293, 370, 440, 587].forEach((f, i) => {
      this.tone(f, f * 1.01, 0.22, 'triangle', 0.055, i * 0.09);
    });
  }

  public trap(): void {
    if (!this.canPlay('trap', 160)) return;
    this.tone(190, 55, 0.22, 'sawtooth', 0.075);
    this.noise(0.14, 700, 0.045);
  }

  public victory(): void {
    [330, 440, 554, 659].forEach((f, i) => {
      this.tone(f, f * 1.01, 0.3, 'triangle', 0.07, i * 0.13);
    });
  }

  public defeat(): void {
    [293, 261, 220, 174].forEach((f, i) => {
      this.tone(f, f * 0.96, 0.34, 'sawtooth', 0.055, i * 0.16);
    });
  }

  public bell(): void {
    if (!this.canPlay('bell', 350)) return;
    this.tone(740, 735, 0.45, 'sine', 0.075);
    this.tone(1480, 1470, 0.25, 'triangle', 0.032);
    this.tone(740, 735, 0.4, 'sine', 0.055, 0.28);
  }

  public convert(): void {
    if (!this.canPlay('convert', 300)) return;
    this.tone(330, 440, 0.22, 'sine', 0.05);
    this.tone(440, 660, 0.28, 'sine', 0.055, 0.14);
    this.tone(660, 880, 0.32, 'triangle', 0.04, 0.28);
  }

  public relic(): void {
    if (!this.canPlay('relic', 400)) return;
    this.tone(523, 526, 0.18, 'triangle', 0.06);
    this.tone(659, 662, 0.2, 'triangle', 0.06, 0.1);
    this.tone(784, 790, 0.32, 'sine', 0.065, 0.2);
  }

  public wonder(): void {
    if (!this.canPlay('wonder', 1000)) return;
    [261, 329, 392, 523, 659].forEach((f, i) => {
      this.tone(f, f * 1.005, 0.42, 'triangle', 0.07, i * 0.12);
    });
  }

  public ability(): void {
    if (!this.canPlay('ability', 300)) return;
    this.tone(240, 480, 0.2, 'sawtooth', 0.05);
    this.tone(523, 784, 0.28, 'triangle', 0.06, 0.06);
    this.noise(0.14, 1600, 0.03, 0.02);
  }

  public thunder(): void {
    if (!this.canPlay('thunder', 4000)) return;
    this.noise(0.65, 220, 0.055);
    this.tone(95, 42, 0.55, 'sawtooth', 0.045, 0.05);
  }

  public missionComplete(): void {
    if (!this.canPlay('missionComplete', 800)) return;
    [392, 494, 587, 784].forEach((f, i) => {
      this.tone(f, f * 1.01, 0.34, 'triangle', 0.065, i * 0.11);
    });
  }
}

export const sfx = new SoundEngine();
