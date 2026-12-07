'use server'

import { getCurrentUser } from '@/lib/auth'
import { toActionError, type ActionResult } from '@/lib/actions'
import { AVATAR_TINTS, PORTIONS } from '@/lib/leave/constants'
import { getPayloadClient } from '@/lib/payload'

type State = ActionResult | null

const unauthenticated: ActionResult = {
  ok: false,
  error: { code: 'unauthenticated', message: 'Your session has ended. Sign in again.' },
}
const str = (fd: FormData, key: string) => {
  const v = fd.get(key)
  return typeof v === 'string' ? v.trim() : ''
}

const MAX_AVATAR_BYTES = 2 * 1024 * 1024

export async function updateProfile(_prev: State, fd: FormData): Promise<ActionResult> {
  const user = await getCurrentUser()
  if (!user) return unauthenticated

  const name = str(fd, 'name')
  const jobTitle = str(fd, 'jobTitle')
  const avatarTint = str(fd, 'avatarTint')
  const removeAvatar = str(fd, 'removeAvatar') === 'on'
  const file = fd.get('avatar')

  const fields: Record<string, string> = {}
  if (!name) fields.name = 'Enter your name.'
  else if (name.length > 80) fields.name = 'Keep your name under 80 characters.'
  if (jobTitle.length > 80) fields.jobTitle = 'Keep your job title under 80 characters.'
  if (avatarTint && !(AVATAR_TINTS as readonly string[]).includes(avatarTint)) fields.avatarTint = 'Choose a colour from the list.'
  const hasFile = file instanceof File && file.size > 0
  if (hasFile && file.size > MAX_AVATAR_BYTES) fields.avatar = 'Choose an image under 2 MB.'
  if (hasFile && !/^image\/(png|jpeg|webp|gif)$/.test(file.type)) fields.avatar = 'Use a PNG, JPG, WebP or GIF image.'
  if (Object.keys(fields).length) {
    return { ok: false, error: { code: 'invalid', message: 'Please check the highlighted fields.', fields } }
  }

  const payload = await getPayloadClient()
  try {
    let avatar: number | null | undefined
    if (hasFile) {
      const media = await payload.create({
        collection: 'media',
        data: { alt: `${name} avatar` },
        file: { data: Buffer.from(await file.arrayBuffer()), mimetype: file.type, name: file.name, size: file.size },
        overrideAccess: false,
        user,
      })
      avatar = media.id
    } else if (removeAvatar) {
      avatar = null
    }
    await payload.update({
      collection: 'users',
      id: user.id,
      data: {
        name,
        jobTitle,
        avatarTint: (avatarTint || null) as (typeof AVATAR_TINTS)[number] | null,
        ...(avatar !== undefined ? { avatar } : {}),
      },
      overrideAccess: false,
      user,
    })
    return { ok: true }
  } catch (err) {
    return { ok: false, error: toActionError(err) }
  }
}

export async function changePassword(_prev: State, fd: FormData): Promise<ActionResult> {
  const user = await getCurrentUser()
  if (!user) return unauthenticated

  const current = String(fd.get('currentPassword') ?? '')
  const next = String(fd.get('newPassword') ?? '')
  const confirm = String(fd.get('confirmPassword') ?? '')
  const fields: Record<string, string> = {}
  if (!current) fields.currentPassword = 'Enter your current password.'
  if (next.length < 10) fields.newPassword = 'Use at least 10 characters.'
  if (next !== confirm) fields.confirmPassword = 'The passwords don’t match.'
  if (Object.keys(fields).length) {
    return { ok: false, error: { code: 'invalid', message: 'Please check the highlighted fields.', fields } }
  }

  const payload = await getPayloadClient()
  try {
    await payload.login({ collection: 'users', data: { username: user.username, password: current } })
  } catch {
    return {
      ok: false,
      error: { code: 'invalid', message: 'Your current password is incorrect.', fields: { currentPassword: 'Incorrect password.' } },
    }
  }
  try {
    await payload.update({ collection: 'users', id: user.id, data: { password: next }, overrideAccess: false, user })
    return { ok: true }
  } catch (err) {
    return { ok: false, error: toActionError(err) }
  }
}

export async function updatePreferences(_prev: State, fd: FormData): Promise<ActionResult> {
  const user = await getCurrentUser()
  if (!user) return unauthenticated
  const mode = str(fd, 'preferredMarkMode')
  if (!(PORTIONS as readonly string[]).includes(mode)) {
    return { ok: false, error: { code: 'invalid', message: 'Choose Full day, AM or PM.' } }
  }
  const payload = await getPayloadClient()
  try {
    await payload.update({
      collection: 'users',
      id: user.id,
      data: { preferredMarkMode: mode as (typeof PORTIONS)[number] },
      overrideAccess: false,
      user,
    })
    return { ok: true }
  } catch (err) {
    return { ok: false, error: toActionError(err) }
  }
}

export async function updateLeaveSettings(_prev: State, fd: FormData): Promise<ActionResult> {
  const user = await getCurrentUser()
  if (!user) return unauthenticated
  if (user.role !== 'admin') return { ok: false, error: { code: 'forbidden', message: 'Only admins can change leave settings.' } }

  const threshold = Number(str(fd, 'coverageThresholdPercent'))
  const entitlement = Number(str(fd, 'defaultAnnualEntitlement'))
  const startMonth = Number(str(fd, 'leaveYearStartMonth'))
  const fields: Record<string, string> = {}
  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 100) fields.coverageThresholdPercent = 'Enter a number from 0 to 100.'
  if (!Number.isFinite(entitlement) || entitlement < 0 || entitlement > 365) fields.defaultAnnualEntitlement = 'Enter a number from 0 to 365.'
  if (!Number.isInteger(startMonth) || startMonth < 1 || startMonth > 12) fields.leaveYearStartMonth = 'Choose a month.'
  if (Object.keys(fields).length) {
    return { ok: false, error: { code: 'invalid', message: 'Please check the highlighted fields.', fields } }
  }

  const payload = await getPayloadClient()
  try {
    await payload.updateGlobal({
      slug: 'leave-settings',
      data: {
        coverageThresholdPercent: threshold,
        defaultAnnualEntitlement: entitlement,
        leaveYearStartMonth: String(startMonth) as '1',
      },
      overrideAccess: false,
      user,
    })
    return { ok: true }
  } catch (err) {
    return { ok: false, error: toActionError(err) }
  }
}
