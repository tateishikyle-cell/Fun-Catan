class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private getCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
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

  private playTone(freq: number, duration: number, type: OscillatorType = 'triangle', gainVal = 0.08, delay = 0) {
    const ctx = this.getCtx();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  diceRoll() {
    this.playTone(220, 0.07, 'square', 0.04, 0);
    this.playTone(280, 0.07, 'triangle', 0.05, 0.06);
    this.playTone(340, 0.09, 'triangle', 0.05, 0.12);
    this.playTone(440, 0.14, 'sine', 0.06, 0.18);
  }

  buildPiece() {
    this.playTone(165, 0.12, 'triangle', 0.11, 0);
    this.playTone(247, 0.14, 'sine', 0.07, 0.05);
  }

  tradeCoin() {
    this.playTone(660, 0.1, 'sine', 0.06, 0);
    this.playTone(880, 0.16, 'sine', 0.06, 0.07);
  }

  baronWarn() {
    this.playTone(146, 0.22, 'sawtooth', 0.05, 0);
    this.playTone(110, 0.32, 'triangle', 0.07, 0.12);
  }

  decreeFanfare() {
    this.playTone(392, 0.14, 'triangle', 0.07, 0);
    this.playTone(493.88, 0.14, 'triangle', 0.07, 0.09);
    this.playTone(587.33, 0.24, 'sine', 0.08, 0.18);
  }

  victoryFanfare() {
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((n, idx) => {
      this.playTone(n, idx === notes.length - 1 ? 0.55 : 0.18, 'triangle', 0.09, idx * 0.11);
    });
  }

  cyberDiceImpact(isDoubles = false) {
    this.playTone(110, 0.08, 'sine', 0.09, 0);
    this.playTone(165, 0.1, 'triangle', 0.08, 0.04);
    this.playTone(520, 0.09, 'sine', 0.05, 0.09);
    if (isDoubles) {
      this.playTone(880, 0.06, 'sawtooth', 0.04, 0.14);
      this.playTone(1180, 0.12, 'sine', 0.06, 0.18);
    }
  }

  cyberCriticalOverload() {
    this.playTone(190, 0.16, 'sawtooth', 0.07, 0);
    this.playTone(130, 0.2, 'sawtooth', 0.07, 0.1);
    this.playTone(75, 0.35, 'square', 0.06, 0.22);
  }

  cyberSectorLock() {
    this.playTone(620, 0.06, 'square', 0.04, 0);
    this.playTone(930, 0.12, 'sine', 0.07, 0.05);
  }

  cyberNodePrint() {
    this.playTone(320, 0.08, 'sine', 0.06, 0);
    this.playTone(480, 0.08, 'sine', 0.06, 0.07);
    this.playTone(720, 0.14, 'triangle', 0.07, 0.14);
  }

  cyberMainframeFuse() {
    this.playTone(260, 0.14, 'sawtooth', 0.05, 0);
    this.playTone(520, 0.16, 'triangle', 0.07, 0.1);
    this.playTone(1040, 0.28, 'sine', 0.08, 0.2);
  }

  cyberGlitchTear() {
    this.playTone(440, 0.05, 'sawtooth', 0.05, 0);
    this.playTone(180, 0.06, 'square', 0.04, 0.05);
    this.playTone(760, 0.09, 'sawtooth', 0.04, 0.1);
  }

  cyberArchiveChime() {
    this.playTone(523.25, 0.1, 'sine', 0.07, 0);
    this.playTone(659.25, 0.1, 'sine', 0.07, 0.08);
    this.playTone(783.99, 0.18, 'triangle', 0.08, 0.16);
  }

  cyberDetentionLock() {
    this.playTone(140, 0.09, 'square', 0.06, 0);
    this.playTone(95, 0.24, 'sawtooth', 0.07, 0.07);
  }
}

export const soundFX = new SoundEngine();
