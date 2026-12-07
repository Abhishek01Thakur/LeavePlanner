'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'

export function NavLink({ href, icon, children }: { href: string; icon: ReactNode; children: ReactNode }) {
  const pathname = usePathname()
  const active = pathname === href || pathname.startsWith(`${href}/`)
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={`flex items-center gap-3 rounded-xl px-4 py-3 text-[15px] transition-colors ${
        active ? 'bg-brand-soft font-medium text-brand' : 'text-ink-2 hover:bg-subtle'
      }`}
    >
      <span className={active ? 'text-brand' : 'text-muted'}>{icon}</span>
      {children}
    </Link>
  )
}
