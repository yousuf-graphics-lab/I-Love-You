import { FINALE_LINES } from '../messages';

interface FinaleProps {
  open: boolean;
  onClose: () => void;
}

/** The romantic reveal, shown beside the glowing flower heart. */
export function Finale({ open, onClose }: FinaleProps) {
  return (
    <section className={`overlay finale ${open ? 'is-visible' : ''}`} aria-hidden={!open}>
      <div className="finale-card">
        <div className="finale-heart" aria-hidden="true">❤</div>
        <p className="finale-line finale-line-1">{FINALE_LINES.first}</p>
        <p className="finale-line finale-line-2">{FINALE_LINES.signature}</p>
        <button className="btn btn-ghost finale-close" onClick={onClose} tabIndex={open ? 0 : -1}>
          Back to the garden 🌷
        </button>
      </div>
    </section>
  );
}
