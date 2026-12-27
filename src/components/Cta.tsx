import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { CREATE_URL, SHARE_TITLE } from '../config';

/** Copy text to the clipboard, with a fallback for non-HTTPS or older browsers. */
async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to the legacy path */
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  ta.remove();
  return ok;
}

/** Closing call to action: "Create yours" and "Send this to her". */
export default function Cta() {
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!note) return;
    const id = window.setTimeout(() => setNote(''), 4000);
    return () => clearTimeout(id);
  }, [note]);

  const send = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: SHARE_TITLE, url });
        return;
      } catch (err) {
        // User dismissed the share sheet: nothing more to do.
        if (err instanceof DOMException && err.name === 'AbortError') return;
        // Otherwise share failed; fall through to copying.
      }
    }
    const ok = await copyText(url);
    // If copying also fails, show the link so it can be selected by hand.
    setNote(ok ? 'link copied, send it to her' : url);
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
      {note && (
        <p className="max-w-full select-all break-all font-mono text-[11px] tracking-widest text-amber-200/80">
          {note}
        </p>
      )}
    </motion.div>
  );
}
