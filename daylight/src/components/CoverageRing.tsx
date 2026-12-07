/** Ring showing the lowest daily availability % in view (spec 7, Q1). */
export function CoverageRing({ percent, good, size = 72 }: { percent: number; good: boolean; size?: number }) {
  const value = Math.max(0, Math.min(100, Math.round(percent)))
  const stroke = 7
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <div
      role="img"
      aria-label={`Lowest daily availability ${value}%`}
      className="relative shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-ring-track)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={good ? 'var(--color-good-ring)' : 'var(--color-warn)'}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${(value / 100) * c} ${c}`}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[17px] font-semibold text-ink">
        {value}
        <span className="ml-px mt-1 text-[10px] font-medium text-muted">%</span>
      </span>
    </div>
  )
}
