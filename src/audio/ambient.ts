/**
 * Procedural audio, so no sound files are needed:
 *  - gentle forest wind (filtered noise with a slow swell)
 *  - occasional birdsong chirps
 *  - a soft, romantic instrumental loop (pads, plucked notes, light delay)
 */
export class AmbientAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timers: number[] = [];
  private running = false;

  /** Creates the audio graph on first call. Must be called from a user gesture. */
  start(): void {
    if (!this.ctx) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.build();
    }
    void this.ctx.resume();
    if (!this.running) {
      this.running = true;
      this.timers.push(window.setInterval(() => this.chirp(), 2600));
      this.timers.push(window.setInterval(() => this.playChord(), 6000));
      this.timers.push(window.setInterval(() => this.pluck(), 780));
      this.playChord();
    }
  }

  setOn(on: boolean): void {
    if (!this.ctx || !this.master) return;
    this.master.gain.setTargetAtTime(on ? 0.85 : 0, this.ctx.currentTime, 0.35);
    if (on) void this.ctx.resume();
  }

  private build(): void {
    const ctx = this.ctx!;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(ctx.destination);

    // Delay for a soft, dreamy space.
    this.delayIn = ctx.createGain();
    const delay = ctx.createDelay(2);
    delay.delayTime.value = 0.42;
    const fb = ctx.createGain();
    fb.gain.value = 0.38;
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 2600;
    this.delayIn.connect(delay);
    delay.connect(fb).connect(delay);
    delay.connect(tone).connect(this.master);
    this.delayIn.connect(this.master);

    // Wind: looping noise through a bandpass, swelling slowly.
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        last = (last + 0.02 * w) / 1.02; // brown-ish noise, softer than white
        d[i] = last * 3.5;
      }
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 520;
    band.Q.value = 0.5;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.16;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.06;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.08;
    lfo.connect(lfoGain).connect(windGain.gain);
    noise.connect(band).connect(windGain).connect(this.master);
    noise.start();
    lfo.start();
  }

  private delayIn: GainNode | null = null;

  private chirp(): void {
    if (!this.ctx || !this.master || this.ctx.state !== 'running' || Math.random() < 0.35) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + 0.05;
    const count = 2 + Math.floor(Math.random() * 3);
    const base = 2200 + Math.random() * 1200;
    for (let i = 0; i < count; i++) {
      const t = t0 + i * 0.16;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 1.35, t + 0.07);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.03, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      osc.connect(g).connect(this.master);
      osc.start(t);
      osc.stop(t + 0.12);
    }
  }

  // Romantic progression: Cmaj7 - Am7 - Fmaj7 - G (MIDI note numbers).
  private static readonly CHORDS = [
    [60, 64, 67, 71],
    [57, 60, 64, 67],
    [65, 69, 72, 76],
    [67, 71, 74, 77],
  ];
  private chordIndex = 0;

  private playChord(): void {
    if (!this.ctx || !this.master || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const chord = AmbientAudio.CHORDS[this.chordIndex % AmbientAudio.CHORDS.length];
    this.chordIndex++;
    const t0 = ctx.currentTime + 0.05;
    const dur = 6;
    const pad = ctx.createBiquadFilter();
    pad.type = 'lowpass';
    pad.frequency.value = 1100;
    pad.connect(this.master);
    if (this.delayIn) pad.connect(this.delayIn);
    for (const note of chord) {
      const f = midiToHz(note - 12);
      for (const detune of [-6, 6]) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = f;
        osc.detune.value = detune;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.028, t0 + 2.2);
        g.gain.setValueAtTime(0.028, t0 + dur - 1.8);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.6);
        osc.connect(g).connect(pad);
        osc.start(t0);
        osc.stop(t0 + dur + 0.7);
      }
    }
  }

  private pluck(): void {
    if (!this.ctx || !this.master || this.ctx.state !== 'running' || Math.random() < 0.45) return;
    const ctx = this.ctx;
    const chord = AmbientAudio.CHORDS[(this.chordIndex + 3) % AmbientAudio.CHORDS.length];
    const note = chord[Math.floor(Math.random() * chord.length)] + 12 + (Math.random() < 0.3 ? 12 : 0);
    const t = ctx.currentTime + 0.02;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = midiToHz(note);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.06, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
    osc.connect(g);
    g.connect(this.master);
    if (this.delayIn) g.connect(this.delayIn);
    osc.start(t);
    osc.stop(t + 1.9);
  }

  dispose(): void {
    this.timers.forEach((id) => window.clearInterval(id));
    this.timers = [];
    this.running = false;
    void this.ctx?.close();
    this.ctx = null;
    this.master = null;
  }
}

function midiToHz(m: number): number {
  return 440 * Math.pow(2, (m - 69) / 12);
}
