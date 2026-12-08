/**
 * Sets every user and CMS admin password to SEED_PASSWORD without touching other data.
 * Run with:  npx payload run src/seed/reset-passwords.ts
 */
import config from '@payload-config'
import { getPayload } from 'payload'

const password = process.env.SEED_PASSWORD
if (!password || password.length < 10) {
  console.error('Set SEED_PASSWORD (10+ characters) in .env first.')
  process.exit(1)
}

const payload = await getPayload({ config })
for (const collection of ['users', 'admins'] as const) {
  const { docs } = await payload.find({ collection, pagination: false, overrideAccess: true })
  for (const doc of docs) {
    await payload.update({ collection, id: doc.id, data: { password }, overrideAccess: true })
  }
  console.log(`Updated ${docs.length} ${collection}`)
}
process.exit(0)
