interface HudProps {
  soundOn: boolean;
  showHint: boolean;
  onAerial: () => void;
  onWalk: () => void;
  onFinale: () => void;
  onEntrance: () => void;
  onToggleSound: () => void;
}

/** On-screen controls shown while exploring the garden. */
export function Hud({ soundOn, showHint, onAerial, onWalk, onFinale, onEntrance, onToggleSound }: HudProps) {
  return (
    <>
      <header className="hud-top">
        <div className="hud-title">
          <span className="hud-kicker">for Samiya</span>
          <span className="hud-name">Your Little Paradise</span>
        </div>
        <div className="hud-actions">
          <button className="chip" onClick={onToggleSound} aria-pressed={soundOn} aria-label={soundOn ? 'Mute sound' : 'Turn sound on'}>
            {soundOn ? '🎵 Sound on' : '🔇 Sound off'}
          </button>
          <button className="chip" onClick={onEntrance}>⟵ Entrance</button>
        </div>
      </header>

      <nav className="hud-bottom">
        <button className="chip chip-strong" onClick={onAerial}>🌸 Aerial view</button>
        <button className="chip" onClick={onWalk}>🚶 Walk the paths</button>
        <button className="chip chip-strong" onClick={onFinale}>💖 Our surprise</button>
      </nav>

      <p className={`hud-hint ${showHint ? 'is-visible' : ''}`}>Drag to look around · Tap a flower for a little note 🌷</p>
    </>
  );
}
