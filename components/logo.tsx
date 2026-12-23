/** The blue stroke of the logo. On its own it marks an answer. */
export function Stroke({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 22.25 22.25" className={className} aria-hidden>
      <path fill="currentColor" d="M0 14.74 14.74 0h7.51L0 22.25Z" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 69 73" className={className} aria-hidden>
      <path
        fill="currentColor"
        d="M51.87 14.75A27.5 27.5 0 1 0 29.5 54.93V46L46 29.5H53.78A3.4 3.4 0 0 1 56.19 35.3L32.5 58.99V73H39.5A11.5 11.5 0 0 0 51 61.5V50.75H52.5A16.5 16.5 0 0 0 52.5 17.75H43.99L22.32 39.42A13 13 0 1 1 37.86 19.64L42.75 14.75Z"
      />
      <path
        className="fill-accent"
        d="M32.5 47.24 47.24 32.5h7.51L32.5 54.75Z"
      />
    </svg>
  );
}
