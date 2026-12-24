import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Georgia County Election and Issue Map',
  description:
    'Explore Georgia election trends and community issues for all 159 counties.',
  alternates: { canonical: '/dashboard' },
  openGraph: {
    title: 'Georgia County Election and Issue Map',
    description:
      'Explore voter drift, election history, demographics, and local issues across Georgia.',
  },
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return children
}
