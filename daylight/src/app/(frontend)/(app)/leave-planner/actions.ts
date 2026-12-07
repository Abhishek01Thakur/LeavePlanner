'use server'

import { getCurrentUser } from '@/lib/auth'
import { toActionError, type ActionResult } from '@/lib/actions'
import { PORTIONS, type Portion } from '@/lib/leave/constants'
import { isValidYMD, isWeekday, toStoredDate } from '@/lib/leave/dates'
import { getPayloadClient } from '@/lib/payload'

type SetLeaveInput = { personId: string; date: string; portion: Portion | null }

/**
 * Set (or clear, with `portion: null`) one person's leave on one day.
 * The viewer may set their own leave; managers anyone below them; admins anyone.
 * The `leave-entries` collection checks access again; this is not the only guard.
 */
export async function setLeave(input: SetLeaveInput): Promise<ActionResult<{ date: string; portion: Portion | null }>> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, error: { code: 'unauthenticated', message: 'Your session has ended. Sign in again.' } }

  // Allowlist and validate input.
  const personId = typeof input?.personId === 'string' ? input.personId.trim() : ''
  const date = input?.date
  const portion = input?.portion ?? null
  if (!/^\d+$/.test(personId)) return { ok: false, error: { code: 'invalid', message: 'Unknown person.' } }
  if (!isValidYMD(date)) return { ok: false, error: { code: 'invalid', message: 'Invalid date.' } }
  if (!isWeekday(date)) return { ok: false, error: { code: 'invalid', message: 'Leave can only be booked on weekdays.' } }
  if (portion !== null && !PORTIONS.includes(portion)) {
    return { ok: false, error: { code: 'invalid', message: 'Choose Full day, AM or PM.' } }
  }

  const payload = await getPayloadClient()
  const isSelf = personId === String(user.id)

  // Who the viewer may edit. Members: themselves only (the collection would otherwise
  // silently re-target a member's create to themselves).
  if (!isSelf && user.role === 'member') {
    return { ok: false, error: { code: 'forbidden', message: 'You can only mark your own leave.' } }
  }
  if (!isSelf && user.role === 'manager') {
    const visible = await payload.find({
      collection: 'users',
      where: { and: [{ id: { equals: personId } }, { managerChain: { equals: user.id } }] },
      depth: 0,
      limit: 1,
      overrideAccess: false,
      user,
      select: {},
    })
    if (!visible.docs.length) {
      return { ok: false, error: { code: 'forbidden', message: 'You can only mark leave for people who report to you.' } }
    }
  }

  try {
    const existing = await payload.find({
      collection: 'leave-entries',
      where: { and: [{ user: { equals: personId } }, { date: { equals: toStoredDate(date) } }] },
      depth: 0,
      limit: 1,
      overrideAccess: false,
      user,
    })
    const current = existing.docs[0]

    if (portion === null) {
      if (current) await payload.delete({ collection: 'leave-entries', id: current.id, overrideAccess: false, user })
    } else if (current) {
      if (current.portion !== portion) {
        await payload.update({
          collection: 'leave-entries',
          id: current.id,
          data: { portion },
          overrideAccess: false,
          user,
        })
      }
    } else {
      await payload.create({
        collection: 'leave-entries',
        data: { user: Number(personId), date: toStoredDate(date), portion },
        overrideAccess: false,
        user,
      })
    }
    // No revalidatePath: pages are dynamic per request; the client calls router.refresh().
    return { ok: true, data: { date, portion } }
  } catch (err) {
    return { ok: false, error: toActionError(err) }
  }
}
