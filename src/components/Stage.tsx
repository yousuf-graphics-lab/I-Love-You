import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { LANGUAGES } from '../data/languages';
import { OVERLAY_TEXT, PORTRAIT_ALT, PORTRAIT_SRC, TIMING } from '../config';
import { TextPortraitEngine, portraitBox } from '../lib/particleEngine';
import Cta from './Cta';

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Full-viewport stage: canvas text cloud → portrait, plus the camera pull-back,
 * light rays, grain, floating language labels and the closing CTA.
 * The area excludes the bottom code panel (see --panel-h in index.css).
 */
export default function Stage() {
  const areaRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<TextPortraitEngine | null>(null);
  const sizeRef = useRef({ w: 0, h: 0 });

  const [size, setSize] = useState({ w: 0, h: 0 });
  const [aspect, setAspect] = useState(3 / 4);
  const [overlay, setOverlay] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [cta, setCta] = useState(false);

  // Track the visible stage size and keep the engine in step with it.
  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const apply = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      sizeRef.current = { w, h };
      setSize({ w, h });
      engineRef.current?.resize(w, h);
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Build the particle engine (samples the portrait), then start the clock and the timeline.
  useEffect(() => {
    let cancelled = false;
    const timers: number[] = [];
    let engine: TextPortraitEngine | null = null;

    (async () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const eng = await TextPortraitEngine.create({ canvas, phrases: LANGUAGES, portraitSrc: PORTRAIT_SRC });
      if (cancelled) return;
      engine = eng;
      engineRef.current = eng;
      setAspect(eng.aspect);
      eng.resize(sizeRef.current.w, sizeRef.current.h);
      eng.play();

      timers.push(window.setTimeout(() => setOverlay(true), TIMING.overlayAtMs));
      timers.push(window.setTimeout(() => setRevealed(true), TIMING.portraitRevealS * 1000));
      timers.push(window.setTimeout(() => setCta(true), TIMING.ctaAtMs));
    })();

    return () => {
      cancelled = true;
      timers.forEach((id) => clearTimeout(id));
      engine?.destroy();
      engineRef.current = null;
    };
  }, []);

  const box = portraitBox(size.w, size.h, aspect);
  const boxStyle = { left: box.x, top: box.y, width: box.w, height: box.h };

  return (
    <div ref={areaRef} className="absolute inset-x-0 top-0 bottom-[var(--panel-h)] overflow-hidden">
      {/* Camera: a slow pull-back from a slightly tight frame */}
      <motion.div
        className="absolute inset-0"
        initial={{ scale: 1.22, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ scale: { duration: 14, ease: EASE }, opacity: { duration: 1.6 } }}
      >
        <Rays />

        <motion.canvas
          ref={canvasRef}
          className="absolute inset-0"
          animate={{ opacity: revealed ? 0 : 1 }}
          transition={{ duration: 2.4, ease: 'easeInOut' }}
        />

        {/* Bloom: a blurred, screen-blended copy of the portrait */}
        <motion.img
          src={PORTRAIT_SRC}
          alt=""
          aria-hidden
          className="absolute object-cover mix-blend-screen blur-[28px]"
          style={boxStyle}
          initial={{ opacity: 0 }}
          animate={{ opacity: revealed ? 0.55 : 0 }}
          transition={{ duration: 3.2, ease: 'easeOut' }}
        />

        {/* The portrait itself: softly lit, with a vignette-style edge mask */}
        <motion.img
          src={PORTRAIT_SRC}
          alt={PORTRAIT_ALT}
          className="absolute object-cover"
          style={{
            ...boxStyle,
            filter: 'contrast(1.05) saturate(0.92) sepia(0.06) brightness(1.04)',
            WebkitMaskImage: 'radial-gradient(ellipse 58% 62% at 50% 50%, #000 62%, transparent 100%)',
            maskImage: 'radial-gradient(ellipse 58% 62% at 50% 50%, #000 62%, transparent 100%)',
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: revealed ? 1 : 0 }}
          transition={{ duration: 2.4, ease: EASE }}
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />

        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_46%,rgba(233,170,80,0.16),transparent_60%)]" />
        <div className="grain pointer-events-none absolute inset-0" />
        <div className="vignette pointer-events-none absolute inset-0" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black to-transparent" />
      </motion.div>

      <FloatingLabels active={!revealed} />

      <AnimatePresence>
        {overlay && (
          <motion.p
            key="overlay"
            initial={{ opacity: 0, y: 14, filter: 'blur(8px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0 }}
            transition={{ duration: 2.2, ease: EASE }}
            className="gold-text glow-text pointer-events-none absolute inset-x-0 top-[4%] text-center font-serif text-3xl italic md:text-5xl"
          >
            {OVERLAY_TEXT}
          </motion.p>
        )}
      </AnimatePresence>

      <AnimatePresence>{cta && <Cta />}</AnimatePresence>
    </div>
  );
}

/** Slow rotating light rays behind the portrait. */
function Rays() {
  const mask = 'radial-gradient(circle, #000 0%, transparent 55%)';
  return (
    <motion.div
      aria-hidden
      className="pointer-events-none absolute left-1/2 top-[46%] h-[120vmax] w-[120vmax] -translate-x-1/2 -translate-y-1/2 opacity-[0.1] mix-blend-screen"
      style={{
        background: 'repeating-conic-gradient(from 0deg, rgba(255,214,140,0.9) 0deg 2deg, transparent 2deg 16deg)',
        WebkitMaskImage: mask,
        maskImage: mask,
      }}
      animate={{ rotate: 360 }}
      transition={{ duration: 140, repeat: Infinity, ease: 'linear' }}
    />
  );
}

/** Language names that drift in at the edges, fade, and make way for the next. */
function FloatingLabels({ active }: { active: boolean }) {
  const [items, setItems] = useState<{ id: number; lang: string; x: number; y: number }[]>([]);

  useEffect(() => {
    if (!active) return;
    let id = 0;
    const timer = window.setInterval(() => {
      const lang = LANGUAGES[Math.floor(Math.random() * LANGUAGES.length)].language;
      const left = Math.random() < 0.5;
      const item = {
        id: id++,
        lang,
        x: left ? 6 + Math.random() * 12 : 74 + Math.random() * 12,
        y: 20 + Math.random() * 50,
      };
      setItems((prev) => [...prev.slice(-5), item]);
    }, 900);
    const stop = window.setTimeout(() => window.clearInterval(timer), TIMING.labelsStopAtMs);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(stop);
    };
  }, [active]);

  return (
    <div className="pointer-events-none absolute inset-0">
      <AnimatePresence>
        {items.map((it) => (
          <motion.span
            key={it.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: [0, 0.9, 0], y: -18 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 3.2, ease: 'easeInOut' }}
            style={{ left: `${it.x}%`, top: `${it.y}%` }}
            className="absolute font-mono text-[10px] uppercase tracking-[0.3em] text-amber-200/70"
          >
            {it.lang}
          </motion.span>
        ))}
      </AnimatePresence>
    </div>
  );
}
