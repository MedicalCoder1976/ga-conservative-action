import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Georgia Civic Resources',
  description:
    'Explore fact-based resources and community talking points about Georgia issues.',
  alternates: { canonical: '/talking-points' },
}

export default function TalkingPointsLayout({ children }: { children: React.ReactNode }) {
  return children
}
