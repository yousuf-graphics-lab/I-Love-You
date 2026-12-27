import { useEffect, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { CODE_FILE, CODE_LINES, COUNTER_START, TIMING } from '../config';

// Simple highlighter: strings, keywords, numbers/booleans, calls, punctuation.
const TOKEN_RE = /('[^']*')|\b(const|let|function|return)\b|\b(\d+)\b|\b(true|false|null)\b|\b([A-Za-z_]\w*)(?=\()/g;

function highlight(src: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let k = 0;
  for (const m of src.matchAll(TOKEN_RE)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push(<span key={k++} className="text-[#e9dcc0]">{src.slice(last, idx)}</span>);
    const [tok, str, kw, num, bool] = m;
    const cls = str
      ? 'text-[#e9b872]'
      : kw
        ? 'text-[#d98fa0]'
        : num || bool
          ? 'text-[#f0a870]'
          : 'text-[#f6d68f]'; // call
    out.push(<span key={k++} className={cls}>{tok}</span>);
    last = idx + tok.length;
  }
  if (last < src.length) out.push(<span key={k++} className="text-[#e9dcc0]">{src.slice(last)}</span>);
  return out;
}

/**
 * Bottom "editor" panel. Types CODE_LINES one by one, with a blinking cursor,
 * and shows the live "I love you" counter in the status bar.
 */
export default function CodePanel({ active }: { active: boolean }) {
  const [go, setGo] = useState(false);
  const [li, setLi] = useState(0); // current line
  const [ci, setCi] = useState(0); // characters typed on that line
  const [count, setCount] = useState(COUNTER_START);

  useEffect(() => {
    if (!active) return;
    const id = window.setTimeout(() => setGo(true), TIMING.typingDelayMs);
    return () => clearTimeout(id);
  }, [active]);

  useEffect(() => {
    if (!go || li >= CODE_LINES.length) return;
    const line = CODE_LINES[li];
    let id: number;
    if (ci >= line.length) {
      id = window.setTimeout(() => {
        setLi(li + 1);
        setCi(0);
      }, 380);
    } else {
      const delay = ci === 0 ? 260 : 28 + Math.random() * 46;
      id = window.setTimeout(() => setCi(ci + 1), delay);
    }
    return () => clearTimeout(id);
  }, [go, li, ci]);

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setCount((c) => c + 1 + Math.floor(Math.random() * 3)), 240);
    return () => clearInterval(id);
  }, [active]);

  const cursorLine = Math.min(li, CODE_LINES.length - 1);

  return (
    <motion.section
      initial={{ y: '100%', opacity: 0 }}
      animate={{ y: active ? 0 : '100%', opacity: active ? 1 : 0 }}
      transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
      aria-label="Code editor"
      className="fixed inset-x-0 bottom-0 z-30 flex h-[var(--panel-h)] flex-col border-t border-amber-900/40 bg-[#0a0807]/95 font-mono text-[11px] text-stone-300 shadow-[0_-20px_60px_rgba(0,0,0,0.8)] backdrop-blur md:text-[13px]"
    >
      {/* Title bar with tab */}
      <div className="flex h-8 shrink-0 items-center justify-between border-b border-white/5 px-3">
        <div className="flex items-center gap-3">
          <span className="flex gap-1.5" aria-hidden>
            <i className="h-2.5 w-2.5 rounded-full bg-[#5a3b30]" />
            <i className="h-2.5 w-2.5 rounded-full bg-[#5c5140]" />
            <i className="h-2.5 w-2.5 rounded-full bg-[#3f4a3a]" />
          </span>
          <span className="rounded-t border-t border-amber-500/40 bg-[#15110e] px-3 py-1 text-amber-100/80">
            {CODE_FILE}
          </span>
        </div>
        <span className="text-stone-600">TypeScript</span>
      </div>

      {/* Editor body: gutter + code */}
      <div className="flex min-h-0 flex-1 overflow-hidden px-2 py-3 leading-relaxed md:px-4">
        <div className="select-none pr-4 text-right text-stone-600" aria-hidden>
          {CODE_LINES.map((_, i) => (
            <div key={i} className={i === cursorLine ? 'text-amber-300/80' : undefined}>
              {i + 1}
            </div>
          ))}
        </div>
        <pre className="m-0 min-w-0 flex-1 overflow-hidden whitespace-pre-wrap break-words font-mono">
          {CODE_LINES.map((line, i) => {
            const text = i < li ? line : i === li ? line.slice(0, ci) : '';
            return (
              <div key={i} className="min-h-[1.6em]">
                {highlight(text)}
                {i === cursorLine && (
                  <span className="ml-px inline-block h-[1.1em] w-[7px] translate-y-[3px] animate-blink bg-amber-300" />
                )}
              </div>
            );
          })}
        </pre>
      </div>

      {/* Status bar with live counter */}
      <div className="flex h-7 shrink-0 items-center justify-between border-t border-white/5 bg-[#16110c] px-3 text-[10px] uppercase tracking-[0.2em] text-amber-200/70">
        <span>● ready · {CODE_LINES.length} lines</span>
        <span className="normal-case tabular-nums tracking-normal text-amber-200">
          {count.toLocaleString('en-US')} “I love you”s
        </span>
      </div>
    </motion.section>
  );
}
