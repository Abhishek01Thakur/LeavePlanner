import type { CollectionConfig } from 'payload'

import { isAnyAdmin, isSignedInAppUser } from '@/access'

export const Media: CollectionConfig = {
  slug: 'media',
  admin: { group: 'System' },
  access: {
    read: () => true,
    create: isSignedInAppUser,
    update: isAnyAdmin,
    delete: isAnyAdmin,
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      required: true,
    },
  ],
  upload: {
    mimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'],
  },
}
