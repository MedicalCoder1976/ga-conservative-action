import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Community Engagement Badges',
  description:
    'Learn how GA Issues recognizes civic participation, voter engagement, and community outreach.',
  alternates: { canonical: '/badges' },
}

export default function BadgesLayout({ children }: { children: React.ReactNode }) {
  return children
}
