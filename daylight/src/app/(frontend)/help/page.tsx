import type { Metadata } from 'next'

import { ChevronDownIcon } from '@/components/icons'
import { AppShell } from '@/components/shell/AppShell'
import { PageHeader } from '@/components/ui'

export const metadata: Metadata = { title: 'Help center' }
export const dynamic = 'force-static'

const FAQ: { q: string; a: string[] }[] = [
  {
    q: 'How do I mark a half day?',
    a: [
      'In the Leave planner, set “Mark as” to AM or PM, then click the day in your row.',
      'If you mark AM on a day that already has PM (or the other way round), it becomes a full day. Marking AM or PM on a full day changes it back to that half day. Clicking a day with the same type again removes it.',
    ],
  },
  {
    q: 'How is coverage calculated?',
    a: [
      'For each day in view, Daylight works out what share of the team is available: everyone counts as 1, a full day out counts as 1 away and a half day as 0.5 away.',
      'A day is Good when more than the coverage threshold (40% unless your admin changed it) of the team is available. The ring shows the lowest availability across the two weeks you’re looking at. Coverage is shown to managers and admins only.',
    ],
  },
  {
    q: 'Who can see my leave?',
    a: [
      'You, your manager and anyone above them in the reporting line, and Daylight admins. Colleagues at your level can’t see your leave.',
      'Managers and admins can also book or change leave for the people below them. When they do, the day shows a small dot and “Booked by …”.',
    ],
  },
  {
    q: 'How do I export leave?',
    a: [
      'Use “Export my leave” (or “Export team leave” for managers) at the top of the Leave planner. You get a CSV file for the two weeks on screen, with only the people you’re allowed to see.',
    ],
  },
  {
    q: 'Why can my balance go negative?',
    a: [
      'Daylight doesn’t enforce leave balances. “Days left” is your allowance minus the days you’ve booked this leave year, just for information. If it goes below zero it turns amber, but you can still book.',
    ],
  },
  {
    q: 'Do I need approval?',
    a: ['No. Marking a day books it straight away. Talk to your manager as usual if your team needs a heads-up.'],
  },
]

export default function HelpPage() {
  return (
    <AppShell>
      <PageHeader crumb="Help center" title="Help center" subtitle="Answers to common questions about Daylight." />
      <div className="max-w-3xl">
        <div className="card divide-y divide-line">
          {FAQ.map((item) => (
            <details key={item.q} className="group px-6 py-1 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[15px] font-medium text-ink">
                {item.q}
                <ChevronDownIcon width={18} height={18} className="shrink-0 text-muted transition-transform group-open:rotate-180" />
              </summary>
              <div className="pb-5 text-[14px] leading-relaxed text-ink-2">
                {item.a.map((p) => (
                  <p key={p} className="mt-2 first:mt-0">
                    {p}
                  </p>
                ))}
              </div>
            </details>
          ))}
        </div>
        <p className="mt-6 text-[13px] text-muted">
          Still stuck? Contact your Daylight admin, who can fix your account, manager or allowance.
        </p>
      </div>
    </AppShell>
  )
}
