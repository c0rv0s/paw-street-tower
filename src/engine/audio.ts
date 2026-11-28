// Zero-asset procedural Web Audio API synthesizer for tactile sim feedback

class SimAudio {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private beep(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.06,
    freqEnd?: number
  ) {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  click() {
    this.beep(520, 0.04, 'square', 0.03, 380);
  }

  place() {
    this.beep(320, 0.07, 'triangle', 0.05, 480);
  }

  upgrade() {
    this.beep(440, 0.08, 'triangle', 0.05, 660);
    setTimeout(() => this.beep(660, 0.1, 'triangle', 0.05, 880), 65);
  }

  contractDone() {
    this.beep(523.25, 0.09, 'sine', 0.06);
    setTimeout(() => this.beep(659.25, 0.09, 'sine', 0.06), 80);
    setTimeout(() => this.beep(783.99, 0.16, 'sine', 0.07), 160);
  }

  warn() {
    this.beep(210, 0.14, 'sawtooth', 0.04, 150);
  }

  shock() {
    this.beep(300, 0.12, 'sawtooth', 0.04, 190);
    setTimeout(() => this.beep(240, 0.18, 'sawtooth', 0.04, 140), 110);
  }
}

export const simAudio = new SimAudio();
