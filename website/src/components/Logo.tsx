/**
 * WildFireForecast mark: a flat flame (fire) with a rising data curve cut
 * into it (forecast / model output).
 */
export function LogoMark({ size = 32, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false">
      <path d="M32 6c3 9 14 15 14 30a14 14 0 0 1-28 0c0-8 4-13 9-17 0 5 2 8 5 9-2-8-2-15 0-22z" fill="#ff5a1f" />
      <polyline
        points="22,44 29,37 35,41 42,31"
        fill="none"
        stroke="#0b0d12"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="42" cy="31" r="2.8" fill="#fff" />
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
