'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useTransition } from 'react'

import { ChevronDownIcon } from '@/components/icons'

export function PeopleFilter({ value, options }: { value: string; options: { value: string; label: string }[] }) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [pending, startTransition] = useTransition()

  return (
    <label className="relative flex items-center gap-2 text-[13px] text-muted">
      <span>People</span>
      <span className="relative">
        <select
          value={value}
          disabled={pending}
          onChange={(e) => {
            const next = new URLSearchParams(params.toString())
            next.set('people', e.target.value)
            startTransition(() => router.push(`${pathname}?${next.toString()}`))
          }}
          className="appearance-none rounded-xl border border-line-strong bg-surface py-2 pl-3 pr-9 text-[13px] font-medium text-ink"
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDownIcon width={16} height={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" />
      </span>
    </label>
  )
}
