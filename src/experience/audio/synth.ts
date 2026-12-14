/**
 * Lightweight WebAudio synthesizer for UI clicks, speech blips, footsteps,
 * orbiter pops, and calm zone pads (Section 17). Zero audio files required for core SFX.
 */

class SynthAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private padGain: GainNode | null = null;
  private padOscs: OscillatorNode[] = [];
  private lastStepMs = 0;
  private lastStingerMs = 0;

  ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.42;
      this.master.connect(this.ctx.destination);

      this.noiseBuffer = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    delay: number,
    dur: number,
    type: OscillatorType = 'triangle',
    peak = 0.12,
    endFreq?: number,
  ) {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peak, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.04);
  }

  private noise(freq: number, dur: number, q: number, peak: number, filterType: BiquadFilterType) {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    src.buffer = this.noiseBuffer;
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, t);
    filter.Q.value = q;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peak, t + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t, Math.random() * 0.4);
    src.stop(t + dur + 0.04);
  }

  playFootstep(surface: string) {
    const now = performance.now();
    if (now - this.lastStepMs < 165) return; // capped at 6/s (Section 17.1)
    this.lastStepMs = now;
    const pitchJitter = 0.94 + Math.random() * 0.12;
    const surfaceFreq: Record<string, number> = {
      concrete: 780,
      paving: 920,
      asphalt: 700,
      gravel: 1650,
      grating: 2100,
      cobbles: 1050,
      marble: 1280,
      tile: 1150,
      boardwalk: 640,
      sand: 520,
    };
    const freq = (surfaceFreq[surface] ?? 800) * pitchJitter;
    this.noise(freq, 0.065, 1.1, 0.16, 'lowpass');
  }

  playBlip() {
    const semitones = (Math.random() - 0.5) * 4;
    const freq = 620 * Math.pow(2, semitones / 12);
    this.tone(freq, 0, 0.045, 'sine', 0.05);
  }

  playPop(index = 0) {
    const freq = 380 * Math.pow(2, Math.min(11, index) / 12);
    this.tone(freq, 0, 0.09, 'triangle', 0.1, freq * 1.35);
  }

  playZoneStinger() {
    const now = performance.now();
    if (now - this.lastStingerMs < 3000) return; // rate limited to once per 3 s
    this.lastStingerMs = now;
    // D major warm pluck chord (D4, F#4, A4, D5)
    [293.66, 369.99, 440, 587.33].forEach((f, idx) => {
      this.tone(f, idx * 0.055, 0.45, 'triangle', 0.08);
    });
  }

  playJump() {
    this.tone(175, 0, 0.28, 'sine', 0.14, 520);
  }

  playClick() {
    this.tone(1100, 0, 0.03, 'square', 0.04);
  }

  setZonePad(enabled: boolean, night: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    const t = ctx.currentTime;

    if (this.padGain) {
      const oldGain = this.padGain;
      const oldOscs = this.padOscs;
      oldGain.gain.cancelScheduledValues(t);
      oldGain.gain.setValueAtTime(oldGain.gain.value, t);
      oldGain.gain.linearRampToValueAtTime(0, t + 1.0);
      oldOscs.forEach((o) => {
        try {
          o.stop(t + 1.1);
        } catch {
          // ignore
        }
      });
      this.padGain = null;
      this.padOscs = [];
    }

    if (!enabled) return;

    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = night > 0.4 ? 620 : 960;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.032, t + 1.2);
    filter.connect(gain);
    gain.connect(this.master);

    // 92 BPM D major warm pad chord
    const notes = night > 0.4 ? [146.83, 220, 277.18] : [146.83, 185.0, 220.0, 293.66];
    const oscs: OscillatorNode[] = [];
    notes.forEach((freq) => {
      [-5, 5].forEach((detune) => {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        osc.detune.value = detune;
        osc.connect(filter);
        osc.start(t);
        oscs.push(osc);
      });
    });
    this.padGain = gain;
    this.padOscs = oscs;
  }
}

export const synthAudio = new SynthAudio();
