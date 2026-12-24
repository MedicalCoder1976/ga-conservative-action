import type { Metadata } from 'next'

type Props = {
  params: Promise<{ county: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { county } = await params
  const countyName = decodeURIComponent(county)
  const title = `${countyName} County Election Data and Local Issues`
  const description = `Explore ${countyName} County election trends, voter drift, demographics, and community-reported local issues.`
  const canonical = `/dashboard/${encodeURIComponent(countyName)}`

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      title,
      description,
      type: 'website',
      url: canonical,
    },
  }
}

export default async function CountyLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ county: string }>
}) {
  const { county } = await params
  const countyName = decodeURIComponent(county)
  const breadcrumbStructuredData = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'GA Issues',
        item: 'https://gaissues.vercel.app/',
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Georgia County Map',
        item: 'https://gaissues.vercel.app/dashboard',
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: `${countyName} County`,
        item: `https://gaissues.vercel.app/dashboard/${encodeURIComponent(countyName)}`,
      },
    ],
  }
  const faqStructuredData = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: `What election data is available for ${countyName} County?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text: `${countyName} County includes presidential election history, voter drift comparisons, demographic context, and estimated non-voter information where available.`,
        },
      },
      {
        '@type': 'Question',
        name: `What local issues are reported in ${countyName} County?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text: `GA Issues displays community-reported local issues for ${countyName} County and indicates the list of issue topics. Placeholder entries without a real issue are not shown as flags.`,
        },
      },
      {
        '@type': 'Question',
        name: `How do I explore ${countyName} County election trends?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text: `Use the ${countyName} County page to compare election cycles, review vote-share and margin shifts, and view available county-level election history.`,
        },
      },
    ],
  }
  const howToStructuredData = {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: `How to explore ${countyName} County data`,
    description: `Find election trends and community issues for ${countyName} County in Georgia.`,
    step: [
      {
        '@type': 'HowToStep',
        position: 1,
        name: 'Open the county page',
        text: `Open the ${countyName} County page from the Georgia county map or dashboard.`,
      },
      {
        '@type': 'HowToStep',
        position: 2,
        name: 'Review election and demographic information',
        text: 'Review available election history, voter drift, demographics, and non-voter estimates.',
      },
      {
        '@type': 'HowToStep',
        position: 3,
        name: 'Add or discuss a local issue',
        text: 'Sign in to report a local issue or record a voter conversation and note.',
      },
    ],
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbStructuredData) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqStructuredData) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(howToStructuredData) }}
      />
      {children}
    </>
  )
}
