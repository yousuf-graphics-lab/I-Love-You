import { useEffect, useRef, useState } from 'react';
import { AmbientMusic } from '../lib/ambientMusic';

/** Optional ambient music. Off by default; the browser needs a click before audio can start. */
export default function MusicToggle() {
  const musicRef = useRef<AmbientMusic | null>(null);
  const [on, setOn] = useState(false);

  useEffect(() => () => musicRef.current?.stop(), []);

  const toggle = () => {
    if (!musicRef.current) musicRef.current = new AmbientMusic();
    if (on) {
      musicRef.current.stop();
      setOn(false);
    } else {
      musicRef.current.start();
      setOn(true);
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={on}
      className="fixed right-4 top-4 z-50 rounded-full border border-amber-200/25 bg-black/40 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.25em] text-amber-100/80 backdrop-blur transition hover:border-amber-200/60"
    >
      {on ? '♪ sound on' : '♪ sound off'}
    </button>
  );
}
