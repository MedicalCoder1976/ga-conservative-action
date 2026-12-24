import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'About GA Issues',
  description:
    'Learn how GA Issues provides transparent Georgia election trends, county data, and civic engagement tools.',
  alternates: { canonical: '/about' },
}

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  const faqStructuredData = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: 'What is GA Issues?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'GA Issues is a civic information platform for Georgia county election trends, demographics, community issues, and voter engagement.',
        },
      },
      {
        '@type': 'Question',
        name: 'How do I use GA Issues?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Explore the Georgia map, select a county, review available election and demographic information, and sign in to record civic activity or community issues.',
        },
      },
      {
        '@type': 'Question',
        name: 'Does GA Issues cover all Georgia counties?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Yes. GA Issues provides pages and map coverage for all 159 Georgia counties.',
        },
      },
    ],
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqStructuredData) }}
      />
      {children}
    </>
  )
}
