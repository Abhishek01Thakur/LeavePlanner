'use server'

import { redirect } from 'next/navigation'

import { safeNext, signIn, signOut, type SignInResult } from './index'

export async function signInAction(_prev: SignInResult | null, fd: FormData): Promise<SignInResult> {
  const username = String(fd.get('username') ?? '')
  const password = String(fd.get('password') ?? '')
  const result = await signIn(username, password)
  if (!result.ok) return result
  redirect(safeNext(fd.get('next')))
}

export async function signOutAction(): Promise<void> {
  await signOut()
  redirect('/login')
}
