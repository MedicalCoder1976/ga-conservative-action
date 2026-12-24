import type { MetadataRoute } from 'next'
import fs from 'node:fs'
import path from 'node:path'

import { siteConfig } from '@/lib/site'

type CountyFeature = {
  properties?: {
    name?: string
  }
}

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date()
  const staticRoutes = [
    '/',
    '/about',
    '/contact',
    '/dashboard',
    '/education',
    '/directory',
    '/talking-points',
    '/badges',
    '/privacy',
    '/terms',
  ]

  const entries: MetadataRoute.Sitemap = staticRoutes.map((route) => ({
    url: `${siteConfig.url}${route}`,
    lastModified: now,
    changeFrequency: route === '/' ? 'daily' : 'weekly',
    priority: route === '/' ? 1 : route === '/dashboard' ? 0.9 : 0.6,
  }))

  const geoJsonPath = path.join(
    process.cwd(),
    'public',
    'data',
    'georgia-counties-all-159.json',
  )

  try {
    const geoJson = JSON.parse(fs.readFileSync(geoJsonPath, 'utf8')) as {
      features?: CountyFeature[]
    }

    for (const feature of geoJson.features || []) {
      const county = feature.properties?.name?.trim()
      if (!county) continue
      entries.push({
        url: `${siteConfig.url}/dashboard/${encodeURIComponent(county)}`,
        lastModified: now,
        changeFrequency: 'weekly',
        priority: 0.8,
      })
    }
  } catch (error) {
    console.error('Unable to build county sitemap entries:', error)
  }

  return entries
}
