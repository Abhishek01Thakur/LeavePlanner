import Link from 'next/link'
import type { ReactNode } from 'react'

import {
  CalendarIcon,
  GridIcon,
  HelpIcon,
  SettingsIcon,
  SparkleIcon,
  UsersIcon,
} from '@/components/icons'

import { AccountMenu, type AccountSummary } from './AccountMenu'
import { NavLink } from './NavLink'

export function AppShell({ account, children }: { account?: AccountSummary | null; children: ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 flex h-screen w-[264px] shrink-0 flex-col border-r border-line bg-surface px-3 pb-4 pt-4">
        <Link href="/overview" className="mb-8 flex items-center gap-3 px-3 py-1.5">
          <span className="inline-flex size-9 items-center justify-center rounded-[10px] bg-gradient-to-br from-[#4c6bff] to-[#3049e0] text-white shadow-sm">
            <SparkleIcon width={20} height={20} />
          </span>
          <span className="text-[22px] font-semibold tracking-tight text-ink">Daylight</span>
        </Link>

        <nav aria-label="Main" className="flex flex-col gap-1.5">
          <NavLink href="/overview" icon={<GridIcon />}>
            Overview
          </NavLink>
          <NavLink href="/leave-planner" icon={<CalendarIcon />}>
            Leave planner
          </NavLink>
          <NavLink href="/team" icon={<UsersIcon />}>
            Team
          </NavLink>
        </nav>

        <div className="mt-auto flex flex-col gap-1.5">
          <nav aria-label="Support" className="flex flex-col gap-1.5">
            <NavLink href="/help" icon={<HelpIcon />}>
              Help center
            </NavLink>
            <NavLink href="/settings" icon={<SettingsIcon />}>
              Settings
            </NavLink>
          </nav>
          <div className="mt-3 border-t border-line pt-4">
            <AccountMenu account={account} />
          </div>
        </div>
      </aside>
      <main id="main" className="min-w-0 flex-1 px-10 pb-12 pt-7 xl:px-12">
        {children}
      </main>
    </div>
  )
}
