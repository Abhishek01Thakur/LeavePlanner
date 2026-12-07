import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import { Admins } from './collections/Admins'
import { LeaveEntries } from './collections/LeaveEntries'
import { Media } from './collections/Media'
import { Users } from './collections/Users'
import { LeaveSettings } from './globals/LeaveSettings'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

/**
 * Standalone build. In the Figma Make template this becomes `buildFigmaConfig({...})` with the
 * same `collections` and `globals`, and without `db`, `secret` or adapters.
 */
export default buildConfig({
  admin: {
    user: Admins.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
    meta: { titleSuffix: ' · Daylight admin' },
  },
  collections: [Admins, Users, LeaveEntries, Media],
  globals: [LeaveSettings],
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: sqliteAdapter({
    client: {
      url: process.env.DATABASE_URL || '',
    },
  }),
  sharp,
  plugins: [],
})
