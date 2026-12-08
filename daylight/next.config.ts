import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(__filename)

// Dev tunnels forward a public host while the Origin header can stay localhost,
// which Next.js rejects as "Invalid Server Actions request". Development only.
const isDev = process.env.NODE_ENV === 'development'
const tunnelHost = '7cf4pzfd-3000.inc1.devtunnels.ms'

const nextConfig: NextConfig = {
  ...(isDev && {
    allowedDevOrigins: [tunnelHost],
    experimental: {
      serverActions: {
        allowedOrigins: [tunnelHost, 'localhost:3000'],
      },
    },
  }),
  images: {
    localPatterns: [
      {
        pathname: '/api/media/file/**',
      },
    ],
  },
  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }

    return webpackConfig
  },
  turbopack: {
    root: path.resolve(dirname),
  },
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
