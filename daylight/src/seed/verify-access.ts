/**
 * Checks the access and hook rules from implementation-plan phase 1 against seeded data.
 * Run with: npm run verify:access   (then `npm run seed` to restore the demo data)
 */
import config from '@payload-config'
import { getPayload } from 'payload'

import type { User } from '@/payload-types'
import { toStoredDate } from '@/lib/leave/dates'

const payload = await getPayload({ config })
let failures = 0
const check = (name: string, ok: boolean, detail = '') => {
  if (!ok) failures++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}
const expectError = async (name: string, fn: () => Promise<unknown>, pattern?: RegExp) => {
  try {
    await fn()
    check(name, false, 'no error thrown')
  } catch (err) {
    const details = ((err as { data?: { errors?: { message: string }[] } }).data?.errors ?? []).map((e) => e.message)
    const msg = [err instanceof Error ? err.message : String(err), ...details].join(' | ')
    check(name, pattern ? pattern.test(msg) : true, msg.slice(0, 80))
  }
}

const users = await payload.find({ collection: 'users', limit: 0, pagination: false, overrideAccess: true, depth: 0 })
const as = (username: string) => {
  const u = users.docs.find((d) => d.username === username)
  if (!u) throw new Error(`Seed user ${username} not found; run npm run seed first`)
  return { ...u, collection: 'users' as const } as User & { collection: 'users' }
}
const alex = as('alex.morgan')
const maya = as('maya.chen')
const ethan = as('ethan.reid')
const priya = as('priya.kapoor')
const sam = as('sam.lee')
const chris = as('chris.ward')
const jordan = as('jordan.blake')
const taylor = as('taylor.nguyen')

const entriesOf = async (viewer: User & { collection: 'users' }, person: User) =>
  (
    await payload.find({
      collection: 'leave-entries',
      where: { user: { equals: person.id } },
      overrideAccess: false,
      user: viewer,
      limit: 0,
      pagination: false,
    })
  ).docs.length

// Weekend and duplicates
await expectError(
  'weekend entry is rejected',
  () => payload.create({ collection: 'leave-entries', data: { user: alex.id, date: toStoredDate('2026-12-12'), portion: 'full' }, overrideAccess: false, user: alex }),
  /weekday/i,
)

const am = await payload.create({ collection: 'leave-entries', data: { user: alex.id, date: toStoredDate('2026-12-28'), portion: 'am' }, overrideAccess: false, user: alex })
await payload.create({ collection: 'leave-entries', data: { user: alex.id, date: toStoredDate('2026-12-28'), portion: 'pm' }, overrideAccess: false, user: alex })
const merged = await payload.find({ collection: 'leave-entries', where: { and: [{ user: { equals: alex.id } }, { date: { equals: toStoredDate('2026-12-28') } }] }, overrideAccess: true })
check('AM then PM on the same day ends as one Full entry', merged.docs.length === 1 && merged.docs[0]!.portion === 'full' && merged.docs[0]!.days === 1, `${merged.docs.length} entries, ${merged.docs[0]?.portion}`)

await expectError(
  'moving an entry onto a day that already has one is rejected',
  () => payload.update({ collection: 'leave-entries', id: merged.docs[0]!.id, data: { date: toStoredDate('2026-12-10') }, overrideAccess: false, user: alex }),
  /already has leave/i,
)
void am

// Visibility
check('member cannot read another member’s entries', (await entriesOf(maya, ethan)) === 0)
check('member can read their own entries', (await entriesOf(maya, maya)) > 0)
const mayaAll = await payload.find({ collection: 'leave-entries', overrideAccess: false, user: maya, limit: 0, pagination: false, depth: 0 })
check('member’s unfiltered list holds only their own entries', mayaAll.docs.every((d) => d.user === maya.id))
check('manager can read a report’s report’s entries', (await entriesOf(alex, sam)) > 0)
check('manager cannot read entries outside their tree', (await entriesOf(alex, chris)) === 0)
check('manager cannot read their own manager’s entries', (await entriesOf(alex, jordan)) === 0)
check('director sees the whole tree below them', (await entriesOf(jordan, sam)) > 0 && (await entriesOf(jordan, chris)) > 0)
check('app admin sees everyone', (await entriesOf(taylor, jordan)) > 0)

// Writing for others
const forSam = await payload.create({ collection: 'leave-entries', data: { user: sam.id, date: toStoredDate('2026-12-29'), portion: 'full' }, overrideAccess: false, user: alex, depth: 0 })
check('manager can write an entry for a report’s report', forSam.user === sam.id && forSam.bookedBy === alex.id)
await expectError(
  'manager cannot write an entry for someone outside their tree',
  () => payload.create({ collection: 'leave-entries', data: { user: chris.id, date: toStoredDate('2026-12-29'), portion: 'full' }, overrideAccess: false, user: alex }),
)
const chrisEntry = (await payload.find({ collection: 'leave-entries', where: { user: { equals: chris.id } }, overrideAccess: true, limit: 1 })).docs[0]!
await expectError(
  'manager cannot delete an entry outside their tree',
  () => payload.delete({ collection: 'leave-entries', id: chrisEntry.id, overrideAccess: false, user: alex }),
)
const memberForOther = await payload.create({ collection: 'leave-entries', data: { user: ethan.id, date: toStoredDate('2026-12-30'), portion: 'am' }, overrideAccess: false, user: maya, depth: 0 })
check('member creating for someone else is forced to themselves', memberForOther.user === maya.id)
await expectError(
  'server-owned fields cannot be set by a client',
  async () => {
    const e = await payload.create({ collection: 'leave-entries', data: { user: maya.id, date: toStoredDate('2026-12-31'), portion: 'am', days: 5, bookedBy: alex.id } as never, overrideAccess: false, user: maya, depth: 0 })
    if (e.days !== 0.5 || e.bookedBy !== maya.id) throw new Error('protected')
    throw new Error('ignored-as-expected')
  },
  /ignored-as-expected/,
)

// Users: field-level protection and people visibility
const mayaUpdated = await payload.update({ collection: 'users', id: maya.id, data: { role: 'admin', manager: null, name: 'Maya Chen' }, overrideAccess: false, user: maya })
check('member cannot change their own role or manager', mayaUpdated.role === 'member' && (mayaUpdated.manager as { id?: number } | number | null) !== null)
const mayaSees = await payload.find({ collection: 'users', overrideAccess: false, user: maya, limit: 0, pagination: false })
check('member sees only themselves in users', mayaSees.docs.length === 1 && mayaSees.docs[0]!.id === maya.id)
const alexSees = await payload.find({ collection: 'users', overrideAccess: false, user: alex, limit: 0, pagination: false, depth: 0 })
check('manager sees self + everyone below (6)', alexSees.docs.length === 6, `${alexSees.docs.map((d) => d.username).join(', ')}`)
await expectError(
  'reporting cycles are rejected',
  () => payload.update({ collection: 'users', id: alex.id, data: { manager: sam.id }, overrideAccess: false, user: taylor }),
  /cycle/i,
)

// Reorg: move Priya (with Sam below her) out of Alex's tree, then back
await payload.update({ collection: 'users', id: priya.id, data: { manager: chris.id }, overrideAccess: false, user: taylor })
check('after a move, the old manager loses the moved subtree at once', (await entriesOf(alex, sam)) === 0 && (await entriesOf(alex, priya)) === 0)
check('after a move, the new manager sees the moved subtree at once', (await entriesOf(chris, sam)) > 0)
const samChain = (await payload.findByID({ collection: 'users', id: sam.id, depth: 0, overrideAccess: true })).managerChain
check('chains below the moved person are recomputed', JSON.stringify(samChain) === JSON.stringify([priya.id, chris.id, jordan.id]), JSON.stringify(samChain))
await payload.update({ collection: 'users', id: priya.id, data: { manager: alex.id }, overrideAccess: false, user: taylor })
check('moving back restores access', (await entriesOf(alex, sam)) > 0 && (await entriesOf(chris, sam)) === 0)

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed')
process.exit(failures ? 1 : 0)
