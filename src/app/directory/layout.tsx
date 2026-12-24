import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Community Directory',
  description:
    'Find Georgia civic and community engagement profiles in the GA Issues directory.',
  alternates: { canonical: '/directory' },
}

export default function DirectoryLayout({ children }: { children: React.ReactNode }) {
  return children
}
