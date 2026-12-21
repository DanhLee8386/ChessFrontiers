interface KingAuraLogoProps {
  size?: number;
  className?: string;
}

export function KingAuraLogo({ size = 36, className = '' }: KingAuraLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`king-aura-glow ${className}`}
      aria-label="Chess Frontiers Logo"
    >
      <defs>
        <radialGradient id="kingAuraGrad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#facc15" stopOpacity="0.85" />
          <stop offset="55%" stopColor="#f59e0b" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill="url(#kingAuraGrad)" />
      <circle
        cx="32"
        cy="32"
        r="24"
        stroke="#fbbf24"
        strokeOpacity="0.45"
        strokeWidth="1.5"
        strokeDasharray="4 3"
      />
      <path
        d="M32 10V18M28 14H36"
        stroke="#fef08a"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M20 45H44L47 28L39 34L32 23L25 34L17 28L20 45Z"
        fill="#fef08a"
        stroke="#92400e"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <rect
        x="19"
        y="48"
        width="26"
        height="5"
        rx="2"
        fill="#fde047"
        stroke="#92400e"
        strokeWidth="2"
      />
    </svg>
  );
}
