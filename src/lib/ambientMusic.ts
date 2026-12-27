/**
 * Soft ambient pad generated with the Web Audio API, so no audio files are needed.
 * To use a real track instead, swap this for an <audio> element with loop=true.
 */
const CHORDS = [
  [146.83, 220.0, 261.63, 329.63], // Dm-ish
  [116.54, 174.61, 220.0, 293.66], // Bb
  [196.0, 246.94, 293.66, 392.0], // G
  [174.61, 220.0, 261.63, 329.63], // F
];

export class AmbientMusic {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private voices: OscillatorNode[] = [];
  private timer: number | null = null;
  private step = 0;

  start() {
    if (this.ctx) return;
    const AC: typeof AudioContext =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AC();
    const now = ctx.currentTime;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0, now);
    master.gain.linearRampToValueAtTime(0.12, now + 4);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.4;
    filter.connect(master);
    master.connect(ctx.destination);

    this.voices = [];
    CHORDS[0].forEach((freq, i) => {
      for (const detune of [-6, 6]) {
        const osc = ctx.createOscillator();
        osc.type = i % 2 ? 'sine' : 'triangle';
        osc.frequency.value = freq;
        osc.detune.value = detune;
        const g = ctx.createGain();
        g.gain.value = 0.06;
        osc.connect(g).connect(filter);
        osc.start();
        this.voices.push(osc);
      }
    });

    this.ctx = ctx;
    this.master = master;
    this.step = 0;
    this.timer = window.setInterval(() => this.nextChord(), 9000);
  }

  private nextChord() {
    if (!this.ctx) return;
    this.step = (this.step + 1) % CHORDS.length;
    const chord = CHORDS[this.step];
    const now = this.ctx.currentTime;
    // Each chord note drives two detuned voices.
    this.voices.forEach((osc, idx) => {
      osc.frequency.linearRampToValueAtTime(chord[idx >> 1], now + 4);
    });
  }

  stop() {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(0, now + 1.5);
    const voices = this.voices;
    window.setTimeout(() => {
      voices.forEach((o) => {
        try {
          o.stop();
        } catch {
          /* already stopped */
        }
      });
      void ctx.close();
    }, 1600);
    this.ctx = null;
    this.master = null;
    this.voices = [];
  }
}
