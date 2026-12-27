/**
 * Canvas text-cloud engine.
 *
 * Each word is pre-rendered once into a cached sprite (glow included), so the
 * per-frame work is just one drawImage() per particle. That keeps the morph
 * smooth at 60fps even with ~1,000 words on screen.
 *
 * Timeline (seconds from play()):
 *   0 – 2.6   words spiral out of the centre and densify (spawn staggered)
 *   6 – 11.6  each word eases from its orbit into its place on the portrait
 *   ~15.5     engine stops; the <img> in Stage.tsx has taken over
 */
import type { LanguagePhrase } from '../data/languages';

export interface PortraitBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Where the portrait sits inside the stage. Stage.tsx uses the same function,
 * so the DOM image and the canvas targets always line up.
 */
export function portraitBox(cw: number, ch: number, aspect: number): PortraitBox {
  let h = ch * 0.74;
  let w = h * aspect;
  const maxW = cw * 0.92;
  if (w > maxW) {
    w = maxW;
    h = w / aspect;
  }
  return { x: (cw - w) / 2, y: ch * 0.46 - h / 2, w, h };
}

interface Target {
  x: number; // 0..1 across the portrait box
  y: number; // 0..1 down the portrait box
  a: number; // 0..1 brightness at that point
}

interface Particle {
  phrase: number;
  size: number;
  color: number;
  angle: number;
  radius: number;
  speed: number;
  spawn: number;
  delay: number;
  swirl: number;
  target: Target;
}

const SIZES = [11, 14, 18];
const COLORS = ['#f7e0a4', '#fff3dc'];
const SHADOW = 'rgba(233,170,80,0.9)';

const SCATTER_DUR = 2.6;
const MORPH_START = 6;
const MORPH_DUR = 3.4;
const MORPH_STAGGER = 2.2;
const STOP_AT = 15.5;

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load ${src}`));
    img.src = src;
  });
}

/** Placeholder silhouette (head + shoulders) if the portrait can't be loaded. */
function fallbackPoints(): Target[] {
  const pts: Target[] = [];
  for (let i = 0; i < 4000; i++) {
    const head = Math.random() < 0.45;
    const cx = 0.5;
    const cy = head ? 0.36 : 0.8;
    const rx = head ? 0.17 : 0.42;
    const ry = head ? 0.22 : 0.18;
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random());
    pts.push({ x: cx + Math.cos(a) * r * rx, y: cy + Math.sin(a) * r * ry, a: 0.5 + 0.5 * Math.random() });
  }
  return pts;
}

/** Turn the portrait into bright sample points by reading its luminance. */
async function samplePortrait(src: string): Promise<{ aspect: number; points: Target[] }> {
  try {
    const img = await loadImage(src);
    const aspect = img.naturalWidth / img.naturalHeight;
    const SW = 120;
    const SH = Math.max(1, Math.round(SW / aspect));
    const c = document.createElement('canvas');
    c.width = SW;
    c.height = SH;
    const g = c.getContext('2d', { willReadFrequently: true });
    if (!g) throw new Error('2d context unavailable');
    g.drawImage(img, 0, 0, SW, SH);
    const data = g.getImageData(0, 0, SW, SH).data;

    const points: Target[] = [];
    for (let y = 0; y < SH; y++) {
      for (let x = 0; x < SW; x++) {
        const i = (y * SW + x) * 4;
        const lum = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
        if (lum > 0.14) {
          points.push({ x: (x + 0.5) / SW, y: (y + 0.5) / SH, a: 0.25 + 0.75 * Math.min(1, lum * 1.1) });
        }
      }
    }
    if (points.length < 50) throw new Error('Portrait too dark to sample');
    return { aspect, points };
  } catch {
    return { aspect: 3 / 4, points: fallbackPoints() };
  }
}

function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export interface EngineOptions {
  canvas: HTMLCanvasElement;
  phrases: LanguagePhrase[];
  portraitSrc: string;
  particleCount?: number;
}

export class TextPortraitEngine {
  readonly aspect: number;
  onDone?: () => void;

  private ctx: CanvasRenderingContext2D;
  private canvas: HTMLCanvasElement;
  private phrases: LanguagePhrase[];
  private particles: Particle[] = [];
  private sprites = new Map<number, HTMLCanvasElement>();
  private dpr = 1;
  private w = 0;
  private h = 0;
  private box: PortraitBox = { x: 0, y: 0, w: 0, h: 0 };
  private raf = 0;
  private t0 = 0;
  private running = false;

  private constructor(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, phrases: LanguagePhrase[], aspect: number, points: Target[], count: number) {
    this.canvas = canvas;
    this.ctx = ctx;
    this.phrases = phrases;
    this.aspect = aspect;

    // Assign each word a target on the portrait. Reuse points with jitter if there are fewer than words.
    const pts = shuffle(points.slice());
    for (let i = 0; i < count; i++) {
      const reuse = i >= pts.length;
      const base = pts[i % pts.length];
      const target: Target = reuse
        ? { x: clamp(base.x + (Math.random() - 0.5) * 0.012), y: clamp(base.y + (Math.random() - 0.5) * 0.012), a: base.a }
        : base;
      this.particles.push({
        phrase: i % phrases.length,
        size: Math.floor(Math.random() * SIZES.length),
        color: Math.random() < 0.7 ? 0 : 1,
        angle: Math.random() * Math.PI * 2,
        radius: 0.35 + Math.random() * 0.6,
        speed: (0.035 + Math.random() * 0.08) * (Math.random() < 0.5 ? -1 : 1),
        spawn: Math.random() * 2.2,
        delay: Math.random(),
        swirl: Math.random() * 2 - 1,
        target,
      });
    }
  }

  /** Samples the portrait (async) and builds the engine. */
  static async create(opts: EngineOptions): Promise<TextPortraitEngine> {
    const ctx = opts.canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D not supported');
    const { aspect, points } = await samplePortrait(opts.portraitSrc);
    const count = opts.particleCount ?? (window.innerWidth < 640 ? 760 : 1100);
    return new TextPortraitEngine(opts.canvas, ctx, opts.phrases, aspect, points, count);
  }

  resize(w: number, h: number) {
    if (w === 0 || h === 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (dpr !== this.dpr) {
      this.sprites.clear(); // sprites are rasterised at a specific DPR
      this.dpr = dpr;
    }
    this.w = w;
    this.h = h;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.box = portraitBox(w, h, this.aspect);
  }

  play() {
    if (this.running) return;
    this.running = true;
    this.t0 = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  private sprite(phrase: number, size: number, color: number): HTMLCanvasElement {
    const key = (phrase * SIZES.length + size) * COLORS.length + color;
    const cached = this.sprites.get(key);
    if (cached) return cached;

    const px = SIZES[size];
    const text = this.phrases[phrase].text;
    const font = `${px}px "Cormorant Garamond", "Noto Serif", "Noto Sans", serif`;
    const measure = document.createElement('canvas').getContext('2d');
    if (!measure) throw new Error('2d context unavailable');
    measure.font = font;
    const pad = Math.ceil(px * 0.8);
    const tw = Math.ceil(measure.measureText(text).width);
    const cw = tw + pad * 2;
    const ch = px * 2 + pad * 2;

    const s = document.createElement('canvas');
    s.width = Math.ceil(cw * this.dpr);
    s.height = Math.ceil(ch * this.dpr);
    const g = s.getContext('2d');
    if (!g) throw new Error('2d context unavailable');
    g.scale(this.dpr, this.dpr);
    g.font = font;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = SHADOW;
    g.shadowBlur = px * 0.7; // baked-in bloom, paid once per sprite
    g.fillStyle = COLORS[color];
    g.fillText(text, cw / 2, ch / 2);

    this.sprites.set(key, s);
    return s;
  }

  private frame = (now: number) => {
    const t = (now - this.t0) / 1000;
    if (t >= STOP_AT) {
      this.running = false;
      this.ctx.clearRect(0, 0, this.w, this.h);
      this.onDone?.();
      return;
    }

    const { ctx, w, h, box, dpr } = this;
    ctx.clearRect(0, 0, w, h);

    const minDim = Math.min(w, h);
    const cx = w / 2;
    const cy = h * 0.46;
    const scatter = easeOutCubic(clamp(t / SCATTER_DUR));
    const breathe = 1 + 0.035 * Math.sin(t * 0.9);

    for (const p of this.particles) {
      const spawn = clamp((t - p.spawn) / 1.2);
      if (spawn <= 0) continue;

      // Orbit position: an elliptical swirl that tightens as the cloud densifies.
      const angle = p.angle + t * p.speed;
      const rr = p.radius * minDim * 0.5 * (0.25 + 0.75 * scatter) * breathe;
      const depth = (Math.sin(angle) + 1) / 2; // 0 = back, 1 = front
      const ox = cx + Math.cos(angle) * rr * 1.2;
      const oy = cy + Math.sin(angle) * rr * 0.58;

      // Morph: eased travel from orbit to portrait target, with a curved swirl on the way.
      const m = easeInOutCubic(clamp((t - MORPH_START - p.delay * MORPH_STAGGER) / MORPH_DUR));
      const tx = box.x + p.target.x * box.w;
      const ty = box.y + p.target.y * box.h;
      const dx = tx - ox;
      const dy = ty - oy;
      const len = Math.hypot(dx, dy) || 1;
      const bow = Math.sin(m * Math.PI) * p.swirl * minDim * 0.14;
      const x = ox + dx * m - (dy / len) * bow;
      const y = oy + dy * m + (dx / len) * bow;

      const orbitAlpha = 0.25 + 0.6 * depth;
      const alpha = spawn * lerp(orbitAlpha, 0.2 + 0.8 * p.target.a, m);
      if (alpha < 0.02) continue;

      const scale = lerp(0.7 + 0.4 * depth, 1, m);
      const s = this.sprite(p.phrase, p.size, p.color);
      const sw = (s.width / dpr) * scale;
      const sh = (s.height / dpr) * scale;
      ctx.globalAlpha = alpha;
      ctx.drawImage(s, x - sw / 2, y - sh / 2, sw, sh);
    }
    ctx.globalAlpha = 1;

    this.raf = requestAnimationFrame(this.frame);
  };
}
