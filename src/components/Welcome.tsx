import { useMemo } from 'react';

interface WelcomeProps {
  visible: boolean;
  revisit: boolean;
  onEnter: () => void;
}

/** Cinematic entrance: falling petals over a glowing dusk gradient. */
export function Welcome({ visible, revisit, onEnter }: WelcomeProps) {
  const petals = useMemo(
    () =>
      Array.from({ length: 34 }, (_, i) => ({
        left: (i * 37) % 100,
        delay: -((i * 1.7) % 12),
        dur: 9 + ((i * 3) % 7),
        size: 10 + ((i * 5) % 14),
        hue: i % 3,
      })),
    [],
  );

  return (
    <section className={`overlay welcome ${visible ? 'is-visible' : ''} ${revisit ? 'is-revisit' : ''}`} aria-hidden={!visible}>
      <div className="welcome-glow" />
      <div className="petal-field" aria-hidden="true">
        {petals.map((p, i) => (
          <span
            key={i}
            className={`petal petal-${p.hue}`}
            style={{ left: `${p.left}%`, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`, width: p.size, height: p.size * 0.7 }}
          />
        ))}
      </div>
      <div className="welcome-card">
        <p className="eyebrow">a secret garden</p>
        <h1 className="welcome-title">Welcome to Your Little Paradise, Samiya 🌸</h1>
        <p className="welcome-sub">A little world of flowers, made with all my love.</p>
        <button className="btn btn-primary" onClick={onEnter} tabIndex={visible ? 0 : -1}>
          {revisit ? 'Walk Back In 🌷' : 'Enter Your Garden'}
        </button>
      </div>
    </section>
  );
}
