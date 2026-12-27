import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { CREATE_URL, SHARE_TITLE } from '../config';

/** Closing call to action: "Create yours" and "Send this to her". */
export default function Cta() {
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!note) return;
    const id = window.setTimeout(() => setNote(''), 2200);
    return () => clearTimeout(id);
  }, [note]);

  const send = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: SHARE_TITLE, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setNote('link copied');
    } catch {
      /* share sheet dismissed or clipboard blocked */
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }}
      className="absolute inset-x-0 bottom-6 z-20 flex flex-col items-center gap-3 px-6 text-center"
    >
      <div className="flex flex-wrap items-center justify-center gap-3">
        <a
          href={CREATE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-full bg-gradient-to-b from-amber-100 to-amber-400 px-6 py-2.5 font-serif text-lg italic text-black shadow-[0_0_30px_rgba(233,170,80,0.45)] transition hover:brightness-110"
        >
          Create yours
        </a>
        <button
          type="button"
          onClick={send}
          className="rounded-full border border-amber-200/30 px-6 py-2.5 font-serif text-lg italic text-amber-100 transition hover:bg-amber-100/10"
        >
          Send this to her
        </button>
      </div>
      {note && <p className="font-mono text-[11px] tracking-widest text-amber-200/70">{note}</p>}
    </motion.div>
  );
}
