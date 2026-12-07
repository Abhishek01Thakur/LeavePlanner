/**
 * Demo seed. Run with:  npm run seed
 *
 * Wipes `leave-entries` and `users`, then recreates the demo org and leave from spec 4.2.
 * Passwords come from SEED_PASSWORD (in .env, never committed); the CMS admin uses the same one.
 */
import config from '@payload-config'
import { getPayload, type Payload } from 'payload'

import type { User } from '@/payload-types'
import { toStoredDate } from '@/lib/leave/dates'
import type { Portion } from '@/lib/leave/constants'

type Seat = {
  username: string
  name: string
  jobTitle: string
  role: 'member' | 'manager' | 'admin'
  manager?: string
  avatarTint?: User['avatarTint']
}

// Order matters: managers before their reports.
const PEOPLE: Seat[] = [
  { username: 'jordan.blake', name: 'Jordan Blake', jobTitle: 'Director of Product', role: 'manager', avatarTint: 'slate' },
  { username: 'alex.morgan', name: 'Alex Morgan', jobTitle: 'Senior Product Designer', role: 'manager', manager: 'jordan.blake' },
  { username: 'maya.chen', name: 'Maya Chen', jobTitle: 'Product Designer', role: 'member', manager: 'alex.morgan', avatarTint: 'blue' },
  { username: 'ethan.reid', name: 'Ethan Reid', jobTitle: 'Frontend Engineer', role: 'member', manager: 'alex.morgan', avatarTint: 'violet' },
  { username: 'priya.kapoor', name: 'Priya Kapoor', jobTitle: 'Product Manager', role: 'manager', manager: 'alex.morgan', avatarTint: 'peach' },
  { username: 'leo.martins', name: 'Leo Martins', jobTitle: 'Backend Engineer', role: 'member', manager: 'alex.morgan', avatarTint: 'green' },
  { username: 'sam.lee', name: 'Sam Lee', jobTitle: 'QA Engineer', role: 'member', manager: 'priya.kapoor', avatarTint: 'amber' },
  { username: 'chris.ward', name: 'Chris Ward', jobTitle: 'Data Analyst', role: 'member', manager: 'jordan.blake', avatarTint: 'rose' },
  { username: 'taylor.nguyen', name: 'Taylor Nguyen', jobTitle: 'People Operations', role: 'admin', avatarTint: 'green' },
]

// [username, date, portion, bookedBy?]
const LEAVE: [string, string, Portion, string?][] = [
  // From the design: March 10 – 21, 2025
  ['alex.morgan', '2025-03-11', 'full'],
  ['alex.morgan', '2025-03-12', 'full'],
  ['alex.morgan', '2025-03-13', 'pm'],
  ['alex.morgan', '2025-03-18', 'full'],
  ['maya.chen', '2025-03-11', 'full'],
  ['maya.chen', '2025-03-12', 'full'],
  ['ethan.reid', '2025-03-14', 'pm'],
  ['ethan.reid', '2025-03-17', 'full', 'alex.morgan'],
  ['priya.kapoor', '2025-03-19', 'full'],
  ['priya.kapoor', '2025-03-20', 'full'],
  ['priya.kapoor', '2025-03-21', 'full'],
  ['leo.martins', '2025-03-10', 'am'],
  // Two more days for Alex earlier in 2025, so "14.5 days left" holds for that view.
  ['alex.morgan', '2025-01-20', 'full'],
  ['alex.morgan', '2025-02-14', 'full'],
  // 2026: some earlier leave and the weeks around today (7 Dec 2026), so the default view isn't empty.
  ...(['2026-04-06', '2026-04-07', '2026-04-08', '2026-04-09', '2026-04-10'] as const).map(
    (d) => ['alex.morgan', d, 'full'] as [string, string, Portion],
  ),
  ['alex.morgan', '2026-08-17', 'full'],
  ['alex.morgan', '2026-08-18', 'full'],
  ['alex.morgan', '2026-12-10', 'full'],
  ['alex.morgan', '2026-12-11', 'am'],
  ['alex.morgan', '2026-12-21', 'full'],
  ['alex.morgan', '2026-12-22', 'full'],
  ['alex.morgan', '2026-12-23', 'full'],
  ['maya.chen', '2026-12-08', 'full'],
  ['maya.chen', '2026-12-09', 'full'],
  ['ethan.reid', '2026-12-07', 'pm'],
  ['ethan.reid', '2026-12-18', 'full', 'alex.morgan'],
  ['priya.kapoor', '2026-12-14', 'full'],
  ['priya.kapoor', '2026-12-15', 'full'],
  ['priya.kapoor', '2026-12-16', 'full'],
  ['leo.martins', '2026-12-17', 'am'],
  ['sam.lee', '2026-12-10', 'full'],
  ['sam.lee', '2026-12-11', 'full', 'priya.kapoor'],
  ['jordan.blake', '2026-12-11', 'full'],
  ['chris.ward', '2026-12-09', 'full'],
]

async function seed(payload: Payload) {
  const password = process.env.SEED_PASSWORD
  if (!password || password.length < 10) {
    throw new Error('Set SEED_PASSWORD (10+ characters) in .env before seeding.')
  }

  payload.logger.info('Resetting leave entries and people…')
  await payload.delete({ collection: 'leave-entries', where: { id: { exists: true } }, overrideAccess: true })
  await payload.delete({ collection: 'users', where: { id: { exists: true } }, overrideAccess: true })

  await payload.updateGlobal({
    slug: 'leave-settings',
    data: { coverageThresholdPercent: 40, defaultAnnualEntitlement: 20, leaveYearStartMonth: '1' },
    overrideAccess: true,
  })

  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'cms-admin@daylight.local'
  const existingAdmin = await payload.find({ collection: 'admins', where: { email: { equals: adminEmail } }, overrideAccess: true })
  if (!existingAdmin.docs.length) {
    await payload.create({ collection: 'admins', data: { email: adminEmail, password, name: 'CMS admin' }, overrideAccess: true })
  }

  const byUsername = new Map<string, User>()
  for (const p of PEOPLE) {
    const doc = await payload.create({
      collection: 'users',
      data: {
        username: p.username,
        password,
        name: p.name,
        jobTitle: p.jobTitle,
        role: p.role,
        manager: p.manager ? byUsername.get(p.manager)!.id : null,
        avatarTint: p.avatarTint ?? null,
        active: true,
      },
      overrideAccess: true,
    })
    byUsername.set(p.username, doc)
    payload.logger.info(`  + ${p.username} (${p.role})`)
  }

  // Book leave as the person themselves (or the manager who booked it), so access and hooks run.
  for (const [username, date, portion, bookedBy] of LEAVE) {
    const person = byUsername.get(username)!
    const actor = byUsername.get(bookedBy ?? username)!
    await payload.create({
      collection: 'leave-entries',
      data: { user: person.id, date: toStoredDate(date), portion },
      overrideAccess: false,
      user: { ...actor, collection: 'users' },
    })
  }
  payload.logger.info(`Seeded ${PEOPLE.length} people and ${LEAVE.length} leave entries.`)
}

const payload = await getPayload({ config })
try {
  await seed(payload)
  process.exit(0)
} catch (err) {
  payload.logger.error(err)
  process.exit(1)
}
