/** Code-made art. A grinning weasel troublemaker, original to Fine Print. */
export const Weasel = ({ size = 64, grin = true }: { size?: number; grin?: boolean }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Fake guest">
    <ellipse cx="32" cy="58" rx="18" ry="4" fill="currentColor" opacity=".12" />
    <circle cx="16" cy="18" r="7" fill="#a8743f" />
    <circle cx="48" cy="18" r="7" fill="#a8743f" />
    <circle cx="16" cy="18" r="3.5" fill="#f2c9a0" />
    <circle cx="48" cy="18" r="3.5" fill="#f2c9a0" />
    <ellipse cx="32" cy="34" rx="22" ry="20" fill="#c08850" />
    <ellipse cx="32" cy="42" rx="14" ry="11" fill="#f6dfc0" />
    <path d="M9 30 q23 -8 46 0 l-2 8 q-21 -6 -42 0z" fill="#2b2118" />
    <circle cx="23" cy="33" r="3.2" fill="#fff" />
    <circle cx="41" cy="33" r="3.2" fill="#fff" />
    <circle cx="24" cy="33.5" r="1.6" fill="#1e1a15" />
    <circle cx="42" cy="33.5" r="1.6" fill="#1e1a15" />
    <ellipse cx="32" cy="42" rx="3" ry="2.2" fill="#2b2118" />
    {grin ? (
      <path d="M22 47 q10 9 20 0" fill="#fff" stroke="#2b2118" strokeWidth="1.8" strokeLinejoin="round" />
    ) : (
      <path d="M25 49 q7 -3 14 0" fill="none" stroke="#2b2118" strokeWidth="1.8" strokeLinecap="round" />
    )}
  </svg>
);

/** Little rubber-stamp ink pip / paper-clip flourish for headers. */
export const Clip = () => (
  <svg width="14" height="28" viewBox="0 0 14 28" aria-hidden>
    <path d="M10 8v13a4 4 0 0 1-8 0V6a3 3 0 0 1 6 0v14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);
