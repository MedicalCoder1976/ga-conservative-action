import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'GA Issues',
    short_name: 'GA Issues',
    description:
      'Georgia election trends, county data, and local community issues.',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#dc2626',
  }
}
