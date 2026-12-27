import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { INTRO_LINES, INTRO_SUBTITLE, INTRO_TITLE, TIMING } from '../config';

const EASE = [0.22, 1, 0.36, 1] as const;

/** Opening title card. Calls onDone after TIMING.introEndMs, then fades out. */
export default function Intro({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const id = window.setTimeout(onDone, TIMING.introEndMs);
    return () => clearTimeout(id);
  }, [onDone]);

  return (
    <motion.div
      exit={{ opacity: 0, filter: 'blur(12px)' }}
      transition={{ duration: 1.4, ease: EASE }}
      className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-black px-8 text-center"
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(233,170,80,0.14),transparent_60%)]" />

      <motion.p
        initial={{ opacity: 0, y: 12, filter: 'blur(8px)' }}
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        transition={{ duration: 2, delay: 0.3, ease: EASE }}
        className="relative font-serif text-xl italic leading-relaxed tracking-wide text-amber-100/80 md:text-2xl"
      >
        {INTRO_LINES[0]}
        <br />
        {INTRO_LINES[1]}
      </motion.p>

      <motion.h1
        initial={{ opacity: 0, y: 12, filter: 'blur(10px)' }}
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        transition={{ duration: 2.4, delay: 2.8, ease: EASE }}
        className="gold-text breathe relative mt-6 font-serif text-6xl italic leading-none md:text-8xl"
      >
        {INTRO_TITLE}
      </motion.h1>

      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 2, delay: 4.4, ease: EASE }}
        className="relative mt-6 max-w-sm font-serif text-base italic leading-relaxed text-amber-100/55 md:text-lg"
      >
        {INTRO_SUBTITLE}
      </motion.p>
    </motion.div>
  );
}
