import 'server-only'

import config from '@payload-config'
import { getPayload, type CollectionSlug, type PayloadRequest } from 'payload'
import { cache } from 'react'

export const getPayloadClient = cache(() => getPayload({ config }))

/**
 * Find one document by a field value with access control applied for `user`.
 * Returns null when it doesn't exist or the user may not see it.
 */
export async function findByField<T = unknown>(
  collection: CollectionSlug,
  field: string,
  value: string | number,
  user: PayloadRequest['user'],
  depth = 0,
): Promise<T | null> {
  const payload = await getPayloadClient()
  const res = await payload.find({
    collection,
    where: { [field]: { equals: value } },
    limit: 1,
    depth,
    overrideAccess: false,
    user,
  })
  return (res.docs[0] as T) ?? null
}
