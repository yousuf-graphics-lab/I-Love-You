interface LoadingProps {
  visible: boolean;
}

/** Loading screen: a stem grows and blooms flowers while the garden is built. */
export function Loading({ visible }: LoadingProps) {
  return (
    <section className={`overlay loading ${visible ? 'is-visible' : ''}`} aria-hidden={!visible} role="status">
      <svg className="grow" viewBox="0 0 240 260" aria-hidden="true">
        <path className="stem" d="M120 250 C 118 200, 124 150, 120 110" />
        <path className="leaf leaf-l" d="M120 200 C 90 190, 84 165, 92 150 C 110 160, 120 176, 120 200 Z" />
        <path className="leaf leaf-r" d="M120 170 C 150 160, 156 136, 148 122 C 130 132, 120 148, 120 170 Z" />
        <g className="bloom bloom-a">
          <circle cx="120" cy="96" r="16" fill="#ff6f9f" />
          <circle cx="120" cy="96" r="7" fill="#ffd6e6" />
        </g>
        <g className="bloom bloom-b">
          <circle cx="92" cy="122" r="11" fill="#ffffff" />
          <circle cx="92" cy="122" r="4" fill="#ffd27a" />
        </g>
        <g className="bloom bloom-c">
          <circle cx="150" cy="118" r="12" fill="#e94d6e" />
          <circle cx="150" cy="118" r="4" fill="#ffe6ee" />
        </g>
      </svg>
      <p className="loading-title">Growing your garden…</p>
      <div className="loading-bar">
        <span />
      </div>
    </section>
  );
}
