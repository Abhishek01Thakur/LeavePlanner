import type { ReactNode } from 'react'

export function PageHeader({
  crumb,
  title,
  subtitle,
  actions,
}: {
  crumb: string
  title: string
  subtitle?: ReactNode
  actions?: ReactNode
}) {
  return (
    <header className="mb-8 flex items-start justify-between gap-6">
      <div>
        <p className="text-[13px] font-medium text-muted">Workspace / {crumb}</p>
        <h1 className="mt-3 text-[32px] font-semibold leading-tight tracking-[-0.02em] text-ink">{title}</h1>
        {subtitle && <p className="mt-2 text-[15px] text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-3 pt-12">{actions}</div>}
    </header>
  )
}

export function StatCard({
  icon,
  iconTone = 'brand',
  label,
  value,
  unit,
  aside,
  tone,
  children,
}: {
  icon?: ReactNode
  iconTone?: 'brand' | 'orange'
  label: string
  value: ReactNode
  unit?: string
  aside?: ReactNode
  tone?: 'good' | 'warn'
  children?: ReactNode
}) {
  const valueColor = tone === 'good' ? 'text-good' : tone === 'warn' ? 'text-warn' : 'text-ink'
  return (
    <section className="card flex min-h-[126px] items-center gap-5 px-6 py-5" aria-label={label}>
      {icon && (
        <span
          className={`inline-flex size-11 shrink-0 items-center justify-center rounded-xl ${
            iconTone === 'orange' ? 'bg-orange-soft text-orange' : 'bg-brand-soft text-brand'
          }`}
        >
          {icon}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-[13px] text-ink-2">{label}</p>
        <p className={`mt-2 font-semibold leading-none ${valueColor}`}>
          <span className="text-[24px] tracking-tight">{value}</span>
          {unit && <span className="ml-1.5 text-[13px] font-normal text-ink-2">{unit}</span>}
        </p>
        {children}
      </div>
      {aside && <div className="self-end text-[12px] text-muted">{aside}</div>}
    </section>
  )
}

export function EmptyState({ title, body, action }: { title: string; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <p className="text-[15px] font-medium text-ink">{title}</p>
      {body && <p className="mt-1.5 max-w-md text-[13px] text-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function Badge({ tone = 'neutral', children }: { tone?: 'neutral' | 'brand' | 'warn' | 'good' | 'half'; children: ReactNode }) {
  const cls = {
    neutral: 'bg-subtle text-ink-2 border border-line',
    brand: 'bg-chip-full text-chip-full-ink',
    warn: 'bg-warn-soft text-warn',
    good: 'bg-[#e7f6ee] text-good',
    half: 'chip-half',
  }[tone]
  return <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${cls}`}>{children}</span>
}

export function SectionCard({ title, action, children, className = '' }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      <div className="flex items-center justify-between border-b border-line px-6 py-4">
        <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}
