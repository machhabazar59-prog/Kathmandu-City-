import type { VehicleKind } from './types';

class KathmanduAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private started = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.engineGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(mute ? 0 : 0.03, this.ctx.currentTime, 0.05);
    }
    if (this.sirenGain && this.ctx && mute) {
      this.sirenGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public unlock(): void {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Engine hum oscillator
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 55;
      filter.type = 'lowpass';
      filter.frequency.value = 240;
      gain.gain.value = 0;

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start();

      this.engineOsc = osc;
      this.engineGain = gain;

      // Police siren oscillator
      const sOsc = ctx.createOscillator();
      const sGain = ctx.createGain();
      sOsc.type = 'triangle';
      sOsc.frequency.value = 620;
      sGain.gain.value = 0;
      sOsc.connect(sGain);
      sGain.connect(ctx.destination);
      sOsc.start();
      this.sirenOsc = sOsc;
      this.sirenGain = sGain;

      this.started = true;
    } catch {
      // AudioContext blocked or unavailable
    }
  }

  public updateContinuous(
    active: boolean,
    vehicleKind: VehicleKind | 'on_foot',
    speed: number,
    wantedLevel: number,
    timeSec: number,
  ): void {
    if (!this.ctx || !this.engineOsc || !this.engineGain || !this.sirenOsc || !this.sirenGain) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.sirenGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    if (vehicleKind === 'on_foot') {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
    } else {
      // Helicopter rhythmic turbine chop, Twin-Prop airplane drone, Bike sport rev, Tempo buzz, Bus thrum
      const baseFreq =
        vehicleKind === 'helicopter'
          ? 44 + Math.sin(timeSec * 22) * 5
          : vehicleKind === 'plane'
            ? 68
            : vehicleKind === 'bike'
              ? 96
              : vehicleKind === 'autorickshaw'
                ? 78
                : vehicleKind === 'classic_bus'
                  ? 42
                  : 58;
      const speedMul =
        vehicleKind === 'helicopter'
          ? 1.8
          : vehicleKind === 'plane'
            ? 2.4
            : vehicleKind === 'bike'
              ? 3.8
              : 3.1;
      const freq = baseFreq + Math.min(115, speed * speedMul);
      this.engineOsc.frequency.setTargetAtTime(freq, now, 0.06);
      const gainLvl =
        vehicleKind === 'helicopter' || vehicleKind === 'plane'
          ? 0.042 + Math.min(0.032, speed * 0.0008)
          : 0.032 + Math.min(0.03, speed * 0.001);
      this.engineGain.gain.setTargetAtTime(gainLvl, now, 0.08);
    }

    if (wantedLevel > 0) {
      const wail = 560 + Math.sin(timeSec * 6.5) * 190;
      this.sirenOsc.frequency.setTargetAtTime(wail, now, 0.05);
      this.sirenGain.gain.setTargetAtTime(0.022, now, 0.08);
    } else {
      this.sirenGain.gain.setTargetAtTime(0, now, 0.08);
    }
  }

  public playHorn(vehicleKind: VehicleKind | 'on_foot'): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    if (vehicleKind === 'classic_bus') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(195, now);
      osc.frequency.setValueAtTime(165, now + 0.14);
    } else if (vehicleKind === 'bike') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(590, now);
      osc.frequency.setValueAtTime(640, now + 0.05);
    } else {
      osc.type = 'square';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(480, now + 0.07);
    }
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.29);
  }

  public playCrash(intensity: number): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    const pitch = 95 + Math.random() * 25;
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.22);
    const vol = Math.min(0.18, 0.05 + intensity * 0.008);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playGunshot(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Punchy low crack
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
    oscGain.gain.setValueAtTime(0.18, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(oscGain);
    oscGain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);

    // Filtered noise burst for realistic pistol snap
    const bufLen = Math.floor(this.ctx.sampleRate * 0.12);
    const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.25));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, now);
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.22, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.ctx.destination);
    noise.start(now);
  }

  public playSlash(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(170, now + 0.13);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playReload(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    [320, 480].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + i * 0.11);
      gain.gain.setValueAtTime(0.05, now + i * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.06);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + i * 0.11);
      osc.stop(now + i * 0.11 + 0.07);
    });
  }

  public playChime(isSuccess = true): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = isSuccess ? [523.25, 659.25, 783.99] : [330, 261.63];
    notes.forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      gain.gain.setValueAtTime(0.07, now + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.25);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.26);
    });
  }
}

export const soundFx = new KathmanduAudio();
