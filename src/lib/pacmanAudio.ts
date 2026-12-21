/**
 * Classic 1980s Pac-Man Web Audio synthesizer:
 * - Authentic opening jingle played during the 3-2-1 READY countdown
 * - Classic alternating "waka-waka" pellet chomp sound
 * - Continuous background arcade siren (shifts pitch/speed by remaining pellets & power mode)
 * - Power pellet chime, ghost eaten arpeggio, death spiral, countdown beep, and level clear fanfare
 */

export class PacManAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private wakaToggle = false;
  private sirenTimer: number | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private sirenPhase = 0;
  private muted = false;
  private introTimeouts: number[] = [];

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.28;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (mute) {
      this.stopAll();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'square',
    gainPeak = 0.35,
    startOffset = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.setValueAtTime(gainPeak * 0.85, Math.max(now + 0.015, now + duration - 0.02));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** Plays the iconic 1980 Pac-Man start jingle (~3.0s to match READY -> 3 -> 2 -> 1 -> GO!) */
  public playIntroMelody(): void {
    this.stopIntro();
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Classic notes in Hz (shortened cleanly so it finishes right as "1" hits "GO!")
    const melody: Array<[number, number, number]> = [
      // bar 1 (B)
      [493.88, 0.0, 0.09],
      [987.77, 0.1, 0.09],
      [739.99, 0.2, 0.09],
      [622.25, 0.3, 0.09],
      [987.77, 0.4, 0.06],
      [739.99, 0.48, 0.12],
      [622.25, 0.63, 0.16],
      // bar 2 (C)
      [523.25, 0.82, 0.09],
      [1046.5, 0.92, 0.09],
      [783.99, 1.02, 0.09],
      [659.25, 1.12, 0.09],
      [1046.5, 1.22, 0.06],
      [783.99, 1.3, 0.12],
      [659.25, 1.45, 0.16],
      // bar 3 (B)
      [493.88, 1.64, 0.09],
      [987.77, 1.74, 0.09],
      [739.99, 1.84, 0.09],
      [622.25, 1.94, 0.09],
      [987.77, 2.04, 0.06],
      [739.99, 2.12, 0.12],
      [622.25, 2.27, 0.14],
      // classic turnaround ascending riff
      [622.25, 2.44, 0.05],
      [659.25, 2.5, 0.05],
      [698.46, 2.56, 0.07],
      [698.46, 2.64, 0.05],
      [739.99, 2.7, 0.05],
      [783.99, 2.76, 0.07],
      [783.99, 2.84, 0.05],
      [830.61, 2.9, 0.05],
      [880.0, 2.96, 0.08],
      [987.77, 3.06, 0.18],
    ];

    // Subtle bass accompaniment
    const bass: Array<[number, number, number]> = [
      [123.47, 0.0, 0.3],
      [185.0, 0.4, 0.3],
      [130.81, 0.82, 0.3],
      [196.0, 1.22, 0.3],
      [123.47, 1.64, 0.3],
      [185.0, 2.04, 0.3],
      [123.47, 2.44, 0.25],
      [164.81, 2.72, 0.25],
      [246.94, 3.0, 0.24],
    ];

    melody.forEach(([freq, offset, dur]) => {
      this.playTone(freq, freq, dur, 'square', 0.24, offset);
    });
    bass.forEach(([freq, offset, dur]) => {
      this.playTone(freq, freq, dur, 'triangle', 0.28, offset);
    });
  }

  public stopIntro(): void {
    this.introTimeouts.forEach((id) => window.clearTimeout(id));
    this.introTimeouts = [];
  }

  /** Crisp 80s countdown beep for 3, 2, 1, GO! */
  public playCountdownTick(isGo = false): void {
    if (isGo) {
      this.playTone(784, 1175, 0.16, 'square', 0.28);
    } else {
      this.playTone(440, 392, 0.09, 'square', 0.18);
    }
  }

  /** Classic alternating "waka-waka" sound on eating pellets */
  public playWaka(): void {
    const up = this.wakaToggle;
    this.wakaToggle = !this.wakaToggle;
    if (up) {
      this.playTone(260, 560, 0.075, 'triangle', 0.46);
    } else {
      this.playTone(560, 240, 0.075, 'triangle', 0.46);
    }
  }

  /** Power pellet pickup sound */
  public playPowerPellet(): void {
    this.playTone(320, 740, 0.1, 'square', 0.24, 0);
    this.playTone(440, 880, 0.1, 'square', 0.24, 0.09);
  }

  /** Classic ghost chomp arpeggio */
  public playEatGhost(): void {
    this.playTone(340, 960, 0.09, 'sawtooth', 0.26, 0);
    this.playTone(520, 1280, 0.12, 'square', 0.26, 0.07);
    this.playTone(760, 1520, 0.14, 'square', 0.24, 0.15);
  }

  /** Classic descending Pac-Man death spiral */
  public playDeath(): void {
    this.stopSiren();
    const steps = [
      493, 466, 440, 415, 392, 370, 349, 330, 311, 293, 277, 261,
    ];
    steps.forEach((f, idx) => {
      this.playTone(f, f * 0.88, 0.085, 'sawtooth', 0.22, idx * 0.08);
    });
    this.playTone(180, 82, 0.28, 'sawtooth', 0.22, steps.length * 0.08);
  }

  /** Classic level-clear fanfare */
  public playLevelClear(): void {
    this.stopSiren();
    const notes: Array<[number, number, number]> = [
      [523.25, 0, 0.1],
      [659.25, 0.11, 0.1],
      [783.99, 0.22, 0.1],
      [1046.5, 0.34, 0.26],
      [783.99, 0.62, 0.1],
      [1046.5, 0.74, 0.36],
    ];
    notes.forEach(([f, off, dur]) => {
      this.playTone(f, f, dur, 'square', 0.24, off);
    });
  }

  /** Starts the continuous background arcade siren */
  public startSiren(): void {
    if (this.sirenTimer !== null || this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = 180;
      gain.gain.value = 0.095;
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start();
      this.sirenOsc = osc;
      this.sirenGain = gain;
      this.sirenPhase = 0;

      this.sirenTimer = window.setInterval(() => {
        if (!this.sirenOsc || !this.ctx || this.muted) return;
        this.sirenPhase = (this.sirenPhase + 1) % 2;
      }, 180);
    } catch {
      this.stopSiren();
    }
  }

  /** Updates siren pitch smoothly depending on pellet progress and frightened mode */
  public updateSiren(progress: number, powerMode: boolean): void {
    if (!this.sirenOsc || !this.sirenGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.muted) {
      this.sirenGain.gain.setTargetAtTime(0.0001, now, 0.04);
      return;
    }
    this.sirenGain.gain.setTargetAtTime(powerMode ? 0.12 : 0.095, now, 0.04);
    if (powerMode) {
      // Classic blue-ghost wobbly warble
      const target = this.sirenPhase === 0 ? 520 : 370;
      this.sirenOsc.frequency.setTargetAtTime(target, now, 0.05);
    } else {
      // Classic arcade siren rising in pitch as pellets are cleared
      const base = 155 + progress * 95;
      const peak = 230 + progress * 125;
      this.sirenOsc.frequency.setTargetAtTime(this.sirenPhase === 0 ? base : peak, now, 0.08);
    }
  }

  public stopSiren(): void {
    if (this.sirenTimer !== null) {
      window.clearInterval(this.sirenTimer);
      this.sirenTimer = null;
    }
    if (this.sirenOsc) {
      try {
        this.sirenOsc.stop();
        this.sirenOsc.disconnect();
      } catch {
        // ignore
      }
      this.sirenOsc = null;
    }
    if (this.sirenGain) {
      try {
        this.sirenGain.disconnect();
      } catch {
        // ignore
      }
      this.sirenGain = null;
    }
  }

  public stopAll(): void {
    this.stopIntro();
    this.stopSiren();
  }
}
