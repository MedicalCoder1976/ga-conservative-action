import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Georgia Civic Education',
  description:
    'Learn about Georgia elections, civic participation, local government, and informed community engagement.',
  alternates: { canonical: '/education' },
}

export default function EducationLayout({ children }: { children: React.ReactNode }) {
  return children
}
