import type { Access, FieldAccess, PayloadRequest, Where } from 'payload'

/**
 * Access helpers.
 *
 * Two kinds of signed-in principal exist:
 *  - `admins`: CMS editors who use /admin (Figma SSO in the Figma Make template).
 *  - `users`:  app accounts with a `role` of member / manager / admin.
 *
 * Visibility rule (spec section 2): everyone sees themselves; managers also see everyone
 * whose `managerChain` contains them; app admins and CMS admins see everyone.
 * Constraints are returned as `where` queries so lists are filtered in the database.
 */

type AnyUser = NonNullable<PayloadRequest['user']>

export const isCmsAdminUser = (user: PayloadRequest['user']): boolean =>
  Boolean(user && user.collection === 'admins')

export const isAppUser = (user: PayloadRequest['user']): user is AnyUser & { collection: 'users' } =>
  Boolean(user && user.collection === 'users')

export const isAppAdminUser = (user: PayloadRequest['user']): boolean =>
  isAppUser(user) && (user as { role?: string }).role === 'admin'

/** CMS admin or app admin. */
export const isAnyAdminUser = (user: PayloadRequest['user']): boolean =>
  isCmsAdminUser(user) || isAppAdminUser(user)

export const isAnyAdmin: Access = ({ req }) => isAnyAdminUser(req.user)
export const isCmsAdmin: Access = ({ req }) => isCmsAdminUser(req.user)
export const isSignedInAppUser: Access = ({ req }) => isAppUser(req.user) || isCmsAdminUser(req.user)
export const isAnyAdminField: FieldAccess = ({ req }) => isAnyAdminUser(req.user)
export const denyField: FieldAccess = () => false

/** Users: self, or anyone below me in the reporting tree. Admins: everyone. */
export const selfOrBelowUsers: Access = ({ req }) => {
  const { user } = req
  if (!user) return false
  if (isAnyAdminUser(user)) return true
  if (!isAppUser(user)) return false
  const where: Where = {
    or: [{ id: { equals: user.id } }, { managerChain: { equals: user.id } }],
  }
  return where
}

/** Self only (admins: everyone). Used for profile updates. */
export const selfOrAdmin: Access = ({ req }) => {
  const { user } = req
  if (!user) return false
  if (isAnyAdminUser(user)) return true
  if (!isAppUser(user)) return false
  return { id: { equals: user.id } }
}

/** IDs of every active-or-not user whose manager chain contains `managerId`. */
export async function idsBelow(req: PayloadRequest, managerId: number | string): Promise<(number | string)[]> {
  const result = await req.payload.find({
    collection: 'users',
    where: { managerChain: { equals: managerId } },
    depth: 0,
    limit: 0,
    pagination: false,
    overrideAccess: true,
    select: {},
    req,
  })
  return result.docs.map((d) => d.id)
}

/**
 * Leave entries: own entries, plus entries of anyone below me. Admins: all.
 * Governs read, update and delete. Create is open to signed-in app users; the
 * beforeValidate hook checks the target person.
 */
export const selfOrBelowLeave: Access = async ({ req }) => {
  const { user } = req
  if (!user) return false
  if (isAnyAdminUser(user)) return true
  if (!isAppUser(user)) return false
  const below = await idsBelow(req, user.id)
  const where: Where = {
    or: [{ user: { equals: user.id } }, ...(below.length ? [{ user: { in: below } }] : [])],
  }
  return where
}
