import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Contact GA Issues',
  description: 'Contact the GA Issues team for questions, feedback, and support.',
  alternates: { canonical: '/contact' },
}

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children
}
