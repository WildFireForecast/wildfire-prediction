import { useId } from "react";

/**
 * WildFireForecast mark: a globe graticule (geography), a flame (fire) and
 * a small network of connected nodes inside the flame (AI / model).
 */
export function LogoMark({ size = 32, className = "" }: { size?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`f${id}`} x1="0" y1="1" x2="0.2" y2="0">
          <stop offset="0" stopColor="#ff3d0a" />
          <stop offset="0.55" stopColor="#ff6a1f" />
          <stop offset="1" stopColor="#ffb020" />
        </linearGradient>
        <clipPath id={`c${id}`}>
          <circle cx="32" cy="34" r="22" />
        </clipPath>
      </defs>
      <g fill="none" stroke="currentColor" strokeWidth="1.6" opacity="0.32" clipPath={`url(#c${id})`}>
        <circle cx="32" cy="34" r="21.2" />
        <ellipse cx="32" cy="34" rx="9" ry="21.2" />
        <path d="M10.8 34h42.4M14 23h36M14 45h36" />
      </g>
      <path
        d="M32 6.5c7.4 8.6 15.4 14.7 15.4 26.1A15.4 15.4 0 0 1 16.6 32.6c0-7 3.5-11.6 7.3-15 .2 4.8 2.4 8.3 6 9.5-1.4-8.1-.3-13.8 2.1-20.6z"
        fill={`url(#f${id})`}
      />
      <g stroke="#0b0d12" strokeOpacity="0.55" strokeWidth="1.4" strokeLinecap="round">
        <path d="M27 38.5l5-6.5 5 6.5M32 32v-7" />
      </g>
      <g fill="#fff">
        <circle cx="32" cy="25" r="2.1" />
        <circle cx="32" cy="32" r="2.4" />
        <circle cx="27" cy="38.5" r="2.1" />
        <circle cx="37" cy="38.5" r="2.1" />
      </g>
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 text-fg">
      <LogoMark size={30} />
      {!compact && (
        <span className="text-[15px] font-semibold tracking-[-0.02em]">
          WildFire<span className="text-fire-ink">Forecast</span>
        </span>
      )}
    </span>
  );
}
