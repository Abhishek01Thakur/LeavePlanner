import type { CollectionConfig } from 'payload'

import { isCmsAdmin, isCmsAdminUser } from '@/access'

/**
 * CMS editors who use /admin. In the Figma Make template this collection already exists
 * (Figma SSO); in this standalone build it uses email + password.
 */
export const Admins: CollectionConfig = {
  slug: 'admins',
  labels: { singular: 'CMS admin', plural: 'CMS admins' },
  admin: { useAsTitle: 'email', group: 'System' },
  auth: true,
  access: {
    read: isCmsAdmin,
    create: isCmsAdmin,
    update: isCmsAdmin,
    delete: isCmsAdmin,
    admin: ({ req }) => isCmsAdminUser(req.user),
  },
  fields: [{ name: 'name', type: 'text' }],
}
