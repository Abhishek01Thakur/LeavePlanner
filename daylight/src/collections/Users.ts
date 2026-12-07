import { APIError, ValidationError, type CollectionConfig, type PayloadRequest } from 'payload'

import {
  denyField,
  isAnyAdmin,
  isAnyAdminField,
  selfOrAdmin,
  selfOrBelowUsers,
} from '@/access'
import { AVATAR_TINTS } from '@/lib/leave/constants'

/** Usernames match the future LDAP IDs, e.g. `alex.morgan`. */
export const USERNAME_PATTERN = /^[a-z0-9._-]+$/

type ID = number | string
const idOf = (v: unknown): ID | null => {
  if (v === null || v === undefined || v === '') return null
  if (typeof v === 'object') return ((v as { id?: ID }).id ?? null) as ID | null
  return v as ID
}

/** Walk up from `managerId` and return [manager, their manager, ...]. Throws on cycles. */
async function computeChain(req: PayloadRequest, selfId: ID | null, managerId: ID | null): Promise<ID[]> {
  const chain: ID[] = []
  let current = managerId
  while (current !== null) {
    if (selfId !== null && String(current) === String(selfId)) {
      throw new ValidationError({
        errors: [{ message: 'This would create a reporting cycle.', path: 'manager' }],
      })
    }
    if (chain.some((c) => String(c) === String(current))) {
      throw new ValidationError({
        errors: [{ message: 'The existing reporting line contains a cycle.', path: 'manager' }],
      })
    }
    chain.push(current)
    const next = await req.payload.findByID({
      collection: 'users',
      id: current,
      depth: 0,
      overrideAccess: true,
      select: { manager: true },
      disableErrors: true,
      req,
    })
    current = next ? idOf(next.manager) : null
  }
  return chain
}

export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: 'Person', plural: 'People' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'username', 'jobTitle', 'role', 'manager', 'active'],
    group: 'People',
  },
  auth: {
    loginWithUsername: {
      allowEmailLogin: false,
      requireEmail: false,
      requireUsername: true,
    },
    tokenExpiration: 60 * 60 * 12,
  },
  access: {
    read: selfOrBelowUsers,
    create: isAnyAdmin,
    update: selfOrAdmin,
    delete: isAnyAdmin,
    // Only CMS editors (the `admins` collection) use /admin.
    admin: () => false,
  },
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'jobTitle', type: 'text' },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'member',
      options: [
        { label: 'Member', value: 'member' },
        { label: 'Manager', value: 'manager' },
        { label: 'Admin', value: 'admin' },
      ],
      access: { create: isAnyAdminField, update: isAnyAdminField },
      admin: { position: 'sidebar' },
    },
    {
      name: 'manager',
      type: 'relationship',
      relationTo: 'users',
      index: true,
      access: { create: isAnyAdminField, update: isAnyAdminField },
      admin: { position: 'sidebar', description: 'Who this person reports to.' },
    },
    {
      name: 'managerChain',
      type: 'relationship',
      relationTo: 'users',
      hasMany: true,
      index: true,
      access: { create: denyField, update: denyField },
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'Everyone above this person. Computed from the reporting line.',
      },
    },
    {
      name: 'directReports',
      type: 'join',
      collection: 'users',
      on: 'manager',
      admin: { allowCreate: false },
    },
    {
      name: 'annualEntitlement',
      type: 'number',
      min: 0,
      admin: { description: 'Overrides the default from Leave settings. Informational only.' },
      access: { create: isAnyAdminField, update: isAnyAdminField },
    },
    { name: 'avatar', type: 'upload', relationTo: 'media' },
    {
      name: 'avatarTint',
      type: 'select',
      options: AVATAR_TINTS.map((t) => ({ label: t, value: t })),
    },
    {
      name: 'preferredMarkMode',
      type: 'select',
      defaultValue: 'full',
      options: [
        { label: 'Full day', value: 'full' },
        { label: 'AM', value: 'am' },
        { label: 'PM', value: 'pm' },
      ],
    },
    {
      name: 'active',
      type: 'checkbox',
      defaultValue: true,
      access: { create: isAnyAdminField, update: isAnyAdminField },
      admin: { position: 'sidebar', description: 'Inactive people cannot sign in and are hidden from grids.' },
    },
  ],
  hooks: {
    beforeValidate: [
      ({ data }) => {
        if (data && typeof data.username === 'string') {
          data.username = data.username.trim().toLowerCase()
          if (!USERNAME_PATTERN.test(data.username)) {
            throw new ValidationError({
              errors: [
                {
                  message: 'Use lowercase letters, digits, dots, dashes or underscores (e.g. alex.morgan).',
                  path: 'username',
                },
              ],
            })
          }
        }
        return data
      },
    ],
    beforeChange: [
      async ({ data, originalDoc, operation, req, context }) => {
        if (context?.skipChain) return data
        // Field access has already dropped `manager` from non-admin input, so this value is trusted.
        const managerId = idOf(data.manager !== undefined ? data.manager : originalDoc?.manager)
        const selfId = operation === 'update' ? (originalDoc?.id ?? null) : null
        data.managerChain = await computeChain(req, selfId, managerId)
        return data
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, operation, req, context }) => {
        if (context?.skipChain || operation !== 'update') return doc
        if (String(idOf(doc.manager)) === String(idOf(previousDoc?.manager))) return doc

        // The person moved: recompute the chain of everyone below them.
        const below = await req.payload.find({
          collection: 'users',
          where: { managerChain: { equals: doc.id } },
          depth: 0,
          limit: 0,
          pagination: false,
          overrideAccess: true,
          select: { manager: true },
          req,
        })
        const managerOf = new Map<string, ID | null>(below.docs.map((d) => [String(d.id), idOf(d.manager)]))
        const tail: ID[] = [doc.id, ...((doc.managerChain ?? []) as unknown[]).map((v) => idOf(v) as ID)]

        for (const person of below.docs) {
          const chain: ID[] = []
          let cur = idOf(person.manager)
          while (cur !== null && String(cur) !== String(doc.id)) {
            chain.push(cur)
            cur = managerOf.get(String(cur)) ?? null
          }
          await req.payload.update({
            collection: 'users',
            id: person.id,
            data: { managerChain: [...chain, ...tail] as number[] },
            overrideAccess: true,
            context: { skipChain: true },
            depth: 0,
            req,
          })
        }
        return doc
      },
    ],
    beforeLogin: [
      ({ user }) => {
        if (user && user.active === false) {
          throw new APIError('This account is inactive. Ask an admin to reactivate it.', 403, null, true)
        }
      },
    ],
  },
  timestamps: true,
}
