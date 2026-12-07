import 'server-only'

import config from '@payload-config'
import { login, logout } from '@payloadcms/next/auth'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { cache } from 'react'

import type { User } from '@/payload-types'
import { getPayloadClient } from '@/lib/payload'

/**
 * Auth adapter. Pages and actions call only these three functions (plus `requireUser`).
 * Today: Payload's built-in username + password auth on `users`.
 * Later: replace the bodies with an LDAP bind that maps to the same `users` record by username.
 */

export type AppUser = User & { collection: 'users' }

export type SignInResult =
  | { ok: true }
  | { ok: false; error: { code: 'invalid' | 'inactive' | 'locked' | 'missing'; message: string } }

export async function signIn(username: string, password: string): Promise<SignInResult> {
  const name = username.trim().toLowerCase()
  if (!name || !password) {
    return { ok: false, error: { code: 'missing', message: 'Enter your username and password.' } }
  }
  try {
    await login({ collection: 'users', config, username: name, password })
    return { ok: true }
  } catch (err) {
    const message = err instanceof Error ? err.message : ''
    if (/inactive/i.test(message)) {
      return { ok: false, error: { code: 'inactive', message: 'This account is inactive. Ask an admin to reactivate it.' } }
    }
    if (/locked/i.test(message)) {
      return { ok: false, error: { code: 'locked', message: 'Too many attempts. Try again in a few minutes.' } }
    }
    return { ok: false, error: { code: 'invalid', message: 'That username and password don’t match.' } }
  }
}

export async function signOut(): Promise<void> {
  await logout({ config })
}

/** The signed-in app user, or null. CMS admins (the `admins` collection) are not app users. */
export const getCurrentUser = cache(async (): Promise<AppUser | null> => {
  const payload = await getPayloadClient()
  const { user } = await payload.auth({ headers: await headers() })
  if (!user || user.collection !== 'users') return null
  const appUser = user as AppUser
  if (appUser.active === false) return null
  return appUser
})

/** Redirects to /login?next=… when signed out. */
export async function requireUser(next: string): Promise<AppUser> {
  const user = await getCurrentUser()
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`)
  return user
}

/** Only allow internal paths as a post-login destination. */
export function safeNext(next: unknown): string {
  if (typeof next !== 'string' || !next.startsWith('/') || next.startsWith('//')) return '/overview'
  return next
}
