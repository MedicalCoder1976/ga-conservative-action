'use client'

import { useState, useEffect } from 'react'
import dynamic from 'next/dynamic'
import { ChevronRight, MapPin, TrendingUp, Users, BookOpen, ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

const GeorgiaCountyMapLeaflet = dynamic(
  () => import('@/components/GeorgiaCountyMapLeaflet'),
  { ssr: false, loading: () => <div className="w-full h-96 bg-slate-100 rounded-lg animate-pulse border-2 border-red-600" /> }
)

export default function HomePage() {
  const [electionData, setElectionData] = useState<Record<string, any>>({})
  const [isAdmin, setIsAdmin] = useState(false)
  const [showIssueModal, setShowIssueModal] = useState(false)
  const [countyNames, setCountyNames] = useState<string[]>([])
  const [issueCounty, setIssueCounty] = useState('')
  const [issueTitle, setIssueTitle] = useState('')
  const [issueDetails, setIssueDetails] = useState('')
  const [issueStatus, setIssueStatus] = useState('')
  const [submittingIssue, setSubmittingIssue] = useState(false)
  const router = useRouter()

  const faqItems = [
    {
      question: 'What information does GA Issues provide?',
      answer:
        'GA Issues provides Georgia county election trends, voter drift comparisons, county demographics, estimated non-voter data, and community-reported local issues.',
    },
    {
      question: 'How many Georgia counties are included?',
      answer:
        'GA Issues covers all 159 Georgia counties. You can open the county map or select a county from the dashboard to view its information.',
    },
    {
      question: 'What does voter drift measure?',
      answer:
        'Voter drift compares changes in county Democratic and Republican vote shares across election cycles. A positive Republican change or negative Democratic change is shown to indicate the direction and size of change.',
    },
    {
      question: 'Where do Georgia election results come from?',
      answer:
        'Election results are presented from official election datasets and Georgia election records. Data sources and county-level details should be checked on each record before drawing a conclusion.',
    },
    {
      question: 'How can I report or discuss a local issue?',
      answer:
        'Sign in, choose a Georgia county, and use the local issue tools to report an issue or log a voter conversation and note.',
    },
  ]

  const faqStructuredData = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqItems.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  }

  useEffect(() => {
    let active = true
    fetch('/api/admin/session')
      .then((response) => response.ok ? response.json() : { isAdmin: false })
      .then((data) => {
        if (active) setIsAdmin(Boolean(data.isAdmin))
      })
      .catch(() => {
        if (active) setIsAdmin(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!showIssueModal) return
    fetch('/data/georgia-counties-all-159.json')
      .then((response) => response.ok ? response.json() : null)
      .then((data) => {
        const names = (data?.features || [])
          .map((feature: any) => feature?.properties?.name)
          .filter((name: unknown): name is string => typeof name === 'string')
          .sort((a: string, b: string) => a.localeCompare(b))
        setCountyNames(names)
      })
      .catch(() => setCountyNames([]))
  }, [showIssueModal])

  const submitIssue = async () => {
    setIssueStatus('')
    if (!issueCounty) {
      setIssueStatus('Choose a Georgia county.')
      return
    }
    if (issueTitle.trim().length < 3) {
      setIssueStatus('Enter a clear issue title.')
      return
    }

    setSubmittingIssue(true)
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push(`/auth/login?returnTo=${encodeURIComponent(`/dashboard/${encodeURIComponent(issueCounty)}`)}`)
        return
      }

      const response = await fetch('/api/concerns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add_issue',
          county: issueCounty,
          topic: issueTitle.trim(),
          description: issueDetails.trim(),
          what_they_say: issueDetails.trim(),
          contact_made: false,
        }),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(result.error || 'Unable to report the issue.')
      }

      window.localStorage.removeItem('ga-issues:v5:statewide:flags')
      setShowIssueModal(false)
      setIssueTitle('')
      setIssueDetails('')
      setIssueStatus('')
      router.push(`/dashboard/${encodeURIComponent(issueCounty)}`)
    } catch (error) {
      setIssueStatus(error instanceof Error ? error.message : 'Unable to report the issue.')
    } finally {
      setSubmittingIssue(false)
    }
  }

  const handleCountyClick = (county: string) => {
    router.push(`/dashboard/${encodeURIComponent(county)}`)
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-white via-red-50 to-white text-slate-900 overflow-hidden">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqStructuredData) }}
      />
      {/* Header */}
      <header className="relative z-50 sticky top-0 bg-white/95 backdrop-blur-md border-b-2 border-red-600 shadow-md">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-red-600 rounded-lg flex items-center justify-center font-black text-white text-lg">
              GA
            </div>
            <div>
              <div className="font-black text-xl text-slate-900">GA Issues</div>
              <div className="text-xs text-red-600 font-bold">Community Engagement Platform</div>
            </div>
          </div>
          <nav className="hidden md:flex items-center gap-8">
            <a href="#map" className="text-slate-700 hover:text-red-600 transition font-semibold">View Map</a>
            <a href="#features" className="text-slate-700 hover:text-red-600 transition font-semibold">Features</a>
            {isAdmin && (
              <Link href="/admin/concerns" className="text-slate-700 hover:text-red-600 transition font-semibold">
                Admin
              </Link>
            )}
          </nav>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowIssueModal(true)}
              className="hidden rounded-lg border-2 border-red-600 px-4 py-2.5 text-sm font-bold text-red-600 transition hover:bg-red-50 sm:inline-block"
            >
              🚩 Report Issue
            </button>
            <Link
              href="/auth/login"
              className="bg-red-600 hover:bg-red-700 text-white font-bold px-6 py-3 text-lg rounded-lg transition inline-block"
            >
              Join Now
            </Link>
          </div>
        </div>
      </header>

      <main>
      {/* HERO + MAP LAYOUT: Desktop side-by-side, Mobile stacked */}
      <section className="relative z-10">
        <div className="max-w-7xl mx-auto px-6 py-16 sm:py-24">
          <div className="mb-8 rounded-2xl border-2 border-indigo-500/60 bg-gradient-to-r from-indigo-950/90 via-slate-900 to-red-950/80 p-5 shadow-xl">
            <p className="text-[11px] font-black uppercase tracking-[0.24em] text-indigo-300">New gameplay mode</p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-black text-white">Georgia Strategy Campaign</h2>
            <p className="mt-2 max-w-3xl text-sm sm:text-base text-slate-200">
              Play county-by-county: listen, learn, report real issues, and build measurable civic momentum across Georgia.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {[
                '🗺️ Territory map',
                '🏆 Progress system',
                '🚩 Issue missions',
                '🤝 Community actions',
              ].map((pill) => (
                <span key={pill} className="rounded-full border border-indigo-400/40 bg-indigo-900/30 px-3 py-1 text-xs font-black text-indigo-100">
                  {pill}
                </span>
              ))}
            </div>
          </div>

          <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-5" aria-label="Campaign resources">
            {[
              { icon: '🗣️', label: 'Voice', value: 'Earn by listening' },
              { icon: '📝', label: 'Insight', value: 'Earn by notes' },
              { icon: '🤝', label: 'Trust', value: 'Earn by follow-up' },
              { icon: '📚', label: 'Knowledge', value: 'Earn by learning' },
              { icon: '🌐', label: 'Reach', value: 'Earn by sharing' },
            ].map((resource) => (
              <div key={resource.label} className="rounded-xl border-2 border-amber-500/50 bg-white px-3 py-3 shadow-md">
                <div className="flex items-center gap-2">
                  <span className="text-xl">{resource.icon}</span>
                  <div>
                    <p className="text-xs font-black uppercase tracking-widest text-slate-800">{resource.label}</p>
                    <p className="text-[10px] font-bold text-slate-500">{resource.value}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
          {/* Mobile-first: Map at top, then hero (responsive grid) */}
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* LEFT: Hero Text (shown below on mobile, left on desktop) */}
            <div className="order-2 lg:order-1">
              <div className="mb-6 inline-block">
                <span className="px-4 py-2 rounded-full bg-red-100 border-2 border-red-600 text-red-700 text-sm font-bold">
                  📊 Real Data, Real Impact
                </span>
              </div>
              
              <h1 className="text-5xl sm:text-6xl font-black mb-6 leading-tight tracking-tight text-slate-900">
                <span className="text-red-600">
                  The Issues
                </span>
                <br />
                Are Real.
                <br />
                <span className="text-slate-700">The Game Isn't.</span>
              </h1>
              
              <p className="text-lg sm:text-xl text-slate-700 mb-8 leading-relaxed max-w-xl font-semibold">
                Georgia is changing. Explore verified presidential election trends from 2016 to 2024. Understand what drives political shifts in your county. Track local issues and engage with your community.
              </p>

              <div className="flex flex-col sm:flex-row gap-4 mb-12">
                <Link
                  href="/auth/login"
                  className="bg-red-600 hover:bg-red-700 text-white font-bold px-8 py-4 text-lg rounded-lg flex items-center justify-center gap-2 transition transform hover:scale-105"
                >
                  Explore Now <ArrowRight className="w-5 h-5" />
                </Link>
                <button
                  type="button"
                  onClick={() => setShowIssueModal(true)}
                  className="border-2 border-red-600 bg-white text-red-600 hover:bg-red-50 font-bold px-8 py-4 text-lg rounded-lg transition text-center"
                >
                  🚩 Report a Local Issue
                </button>
                <a
                  href="#map"
                  className="border-2 border-red-600 text-red-600 hover:bg-red-50 font-bold px-8 py-4 text-lg rounded-lg transition text-center"
                >
                  View Map
                </a>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-3 gap-4 pt-8 border-t-2 border-red-600">
                {[
                  { label: '159 Counties', value: 'All of Georgia' },
                  { label: '3 Elections', value: '2016 to 2024' },
                  { label: 'MIT Data', value: 'Presidential Results' },
                ].map((stat, i) => (
                  <div key={i}>
                    <div className="text-2xl sm:text-3xl font-black text-red-600">{stat.label}</div>
                    <div className="text-xs sm:text-sm text-slate-600 font-semibold">{stat.value}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* RIGHT: Interactive Map (shown first on mobile via order, right on desktop) */}
            <div className="order-1 lg:order-2" id="map">
              <GeorgiaCountyMapLeaflet 
                onCountyClick={handleCountyClick}
              />
            </div>
          </div>
        </div>
      </section>

      <section className="relative z-10 max-w-7xl mx-auto px-6 pb-8">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              title: '1) Scout counties',
              text: 'Open the Georgia map and pick a county with active voter drift or local issue pressure.',
              color: 'border-blue-500/50 bg-blue-950/20',
            },
            {
              title: '2) Run listening missions',
              text: 'Log voter contacts, capture notes, and report real concerns to grow county momentum.',
              color: 'border-amber-500/50 bg-amber-950/20',
            },
            {
              title: '3) Build regional reach',
              text: 'Repeat county missions to unlock badges, resources, and stronger Georgia-wide impact.',
              color: 'border-red-500/50 bg-red-950/20',
            },
          ].map((step) => (
            <div key={step.title} className={`rounded-xl border-2 p-5 ${step.color}`}>
              <h3 className="text-lg font-black text-white">{step.title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-200">{step.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="relative z-10 max-w-7xl mx-auto px-6 py-20">
        <div className="text-center mb-16">
          <h2 className="text-4xl sm:text-5xl font-black mb-4 text-slate-900">Get Involved</h2>
          <p className="text-xl text-slate-700 font-semibold">Simple steps to understand what's happening in Georgia</p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {[
            {
              num: '01',
              title: 'Sign In',
              desc: 'Use Google or email. No complex forms needed.',
              icon: '🔐',
            },
            {
              num: '02',
              title: 'View the Map',
              desc: 'See how Georgia has changed from 2016 to 2024.',
              icon: '📊',
            },
            {
              num: '03',
              title: 'Choose Your County',
              desc: 'Focus on the county that matters to you. Track local data and issues.',
              icon: '📍',
            },
          ].map((step, i) => (
            <div
              key={i}
              className="bg-white border-2 border-red-600 hover:shadow-lg rounded-xl p-8 transition group"
            >
              <div className="flex items-start gap-4 mb-4">
                <span className="text-4xl">{step.icon}</span>
                <span className="text-3xl font-black text-red-600">{step.num}</span>
              </div>
              <h3 className="text-xl font-black mb-3 text-slate-900 group-hover:text-red-600 transition">{step.title}</h3>
              <p className="text-slate-700 font-semibold">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Why Georgia Matters */}
      <section id="why" className="relative z-10 max-w-7xl mx-auto px-6 py-20">
        <div className="grid md:grid-cols-2 gap-12 items-center">
          <div>
            <h2 className="text-4xl sm:text-5xl font-black mb-6 text-red-600">
              Georgia Is Changing
            </h2>
            <p className="text-xl text-slate-700 mb-6 leading-relaxed font-semibold">
              Compare verified county presidential results across 2016, 2020, and 2024 to understand Georgia's political shifts.
            </p>
            <p className="text-lg text-slate-700 mb-6 leading-relaxed font-semibold">
              Understanding these patterns helps you understand what's actually happening in your county.
            </p>
            <ul className="space-y-4">
              {[
                'See MIT-verified election data from 2016-2024',
                'Understand demographic shifts',
                'Track what matters in your county',
                'Engage based on facts, not politics',
              ].map((item, i) => (
                <li key={i} className="flex items-center gap-3 text-slate-700 font-semibold">
                  <ChevronRight className="w-5 h-5 text-red-600 flex-shrink-0" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {[
              { icon: '📊', label: 'Election Data', desc: '5 elections tracked' },
              { icon: '📈', label: 'Trends', desc: 'What\'s changing' },
              { icon: '👥', label: 'Demographics', desc: 'Who lives here' },
              { icon: '🎯', label: 'Insights', desc: 'What it means' },
            ].map((item, i) => (
              <div key={i} className="bg-white border-2 border-red-600 rounded-lg p-6 text-center hover:shadow-lg transition">
                <div className="text-4xl mb-3">{item.icon}</div>
                <h4 className="font-black mb-1 text-slate-900">{item.label}</h4>
                <p className="text-sm text-slate-700 font-semibold">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="relative z-10 max-w-7xl mx-auto px-6 py-20">
        <div className="text-center mb-16">
          <h2 className="text-4xl sm:text-5xl font-black mb-4">Powerful Features</h2>
          <p className="text-xl text-slate-300">Everything you need to stay informed and engaged</p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {[
            { icon: '🗺️', title: '159 Counties', desc: 'Full coverage of Georgia' },
            { icon: '📈', title: 'Live Data', desc: 'Election results & trends' },
            { icon: '👤', title: 'Your Profile', desc: 'Public engagement stats' },
            { icon: '🏆', title: 'Recognition', desc: 'Badges & achievements' },
            { icon: '📚', title: 'Resources', desc: 'Civic learning materials' },
            { icon: '💬', title: 'Community', desc: 'Connect with others' },
          ].map((feature, i) => (
            <div key={i} className="bg-gradient-to-br from-slate-800/30 to-slate-900/30 border border-slate-700 rounded-lg p-6 hover:border-blue-500/50 transition">
              <div className="text-4xl mb-3">{feature.icon}</div>
              <h3 className="font-black mb-2">{feature.title}</h3>
              <p className="text-slate-400 text-sm">{feature.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Direct answers for users and AI answer engines */}
      <section id="answers" className="relative z-10 max-w-5xl mx-auto px-6 py-20">
        <div className="text-center mb-10">
          <p className="text-sm font-black uppercase tracking-[0.2em] text-red-600">Direct answers</p>
          <h2 className="mt-3 text-4xl font-black text-slate-900">Frequently Asked Questions</h2>
        </div>
        <div className="space-y-4">
          {[
            {
              question: 'What information does GA Issues provide?',
              answer:
                'GA Issues provides Georgia county election trends, voter drift comparisons, county demographics, estimated non-voter data, and community-reported local issues.',
            },
            {
              question: 'How many Georgia counties are included?',
              answer:
                'GA Issues covers all 159 Georgia counties. You can open the county map or select a county from the dashboard to view its information.',
            },
            {
              question: 'What does voter drift measure?',
              answer:
                'Voter drift compares changes in county Democratic and Republican vote shares across election cycles, showing the direction and size of a county-level shift.',
            },
            {
              question: 'Where do Georgia election results come from?',
              answer:
                'Election results are presented from official election datasets and Georgia election records. Source details should be checked alongside individual county results.',
            },
            {
              question: 'How can I report or discuss a local issue?',
              answer:
                'Sign in, choose a Georgia county, and use the local issue tools to report an issue or log a voter conversation and note.',
            },
          ].map((item) => (
            <details
              key={item.question}
              className="group rounded-xl border-2 border-slate-200 bg-white px-6 py-5 shadow-sm"
            >
              <summary className="cursor-pointer list-none font-black text-slate-900">
                <span className="flex items-center justify-between gap-4">
                  <span>{item.question}</span>
                  <span className="text-red-600 transition group-open:rotate-45">+</span>
                </span>
              </summary>
              <p className="mt-4 leading-7 text-slate-700">{item.answer}</p>
            </details>
          ))}
        </div>
      </section>

      {/* CTA Section */}
      <section className="relative z-10 max-w-4xl mx-auto px-6 py-20">
        <div className="bg-gradient-to-r from-red-100 to-red-50 border-2 border-red-600 rounded-2xl p-12 text-center">
          <h2 className="text-3xl sm:text-4xl font-black mb-4 text-slate-900">Ready to Get Involved?</h2>
          <p className="text-lg text-slate-700 mb-8 font-semibold">
            Start tracking local issues, connecting with your community, and making an impact today.
          </p>
          <Link
            href="/auth/login"
            className="inline-block bg-red-600 hover:bg-red-700 text-white font-bold px-8 py-4 text-lg rounded-lg transition transform hover:scale-105"
          >
            Get Started Now
          </Link>
        </div>
      </section>
      </main>

      {showIssueModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-issue-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowIssueModal(false)
          }}
        >
          <div className="w-full max-w-lg rounded-2xl border-2 border-red-600 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.2em] text-red-600">Community report</p>
                <h2 id="report-issue-title" className="mt-1 text-2xl font-black text-slate-900">
                  Report a local issue
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Choose a county and describe what voters are saying. Sign-in is required to submit.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIssueModal(false)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-black text-slate-600 transition hover:bg-slate-100"
                aria-label="Close issue form"
              >
                ×
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <label className="block">
                <span className="mb-2 block text-sm font-black text-slate-800">County</span>
                <select
                  value={issueCounty}
                  onChange={(event) => setIssueCounty(event.target.value)}
                  className="w-full rounded-lg border-2 border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-red-600"
                >
                  <option value="">Select a Georgia county</option>
                  {countyNames.map((countyName) => (
                    <option key={countyName} value={countyName}>{countyName}</option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="mb-2 block text-sm font-black text-slate-800">Issue title</span>
                <input
                  value={issueTitle}
                  onChange={(event) => setIssueTitle(event.target.value)}
                  placeholder="e.g. Property taxes are too high"
                  maxLength={120}
                  className="w-full rounded-lg border-2 border-slate-300 px-4 py-3 text-slate-900 outline-none placeholder:text-slate-400 focus:border-red-600"
                />
              </label>

              <label className="block">
                <span className="mb-2 block text-sm font-black text-slate-800">What are voters saying?</span>
                <textarea
                  value={issueDetails}
                  onChange={(event) => setIssueDetails(event.target.value)}
                  placeholder="Add a short, non-personal summary..."
                  maxLength={1000}
                  className="min-h-28 w-full rounded-lg border-2 border-slate-300 px-4 py-3 text-slate-900 outline-none placeholder:text-slate-400 focus:border-red-600"
                />
              </label>

              {issueStatus && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700">
                  {issueStatus}
                </p>
              )}

              <button
                type="button"
                onClick={submitIssue}
                disabled={submittingIssue}
                className="w-full rounded-xl bg-red-600 px-5 py-4 font-black text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submittingIssue ? 'Submitting...' : '🚩 Submit local issue'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="relative z-10 border-t-2 border-red-600 mt-20 pt-12 pb-8 px-6 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="grid md:grid-cols-4 gap-8 mb-8">
            <div>
              <h3 className="font-black mb-4 text-slate-900">GA Issues</h3>
              <p className="text-slate-700 text-sm font-semibold">Community engagement platform for Georgia counties.</p>
            </div>
            <div>
              <h4 className="font-black mb-3 text-slate-900">Product</h4>
              <ul className="space-y-2 text-sm text-slate-700">
                <li><a href="#how-it-works" className="hover:text-red-600 transition font-semibold">How It Works</a></li>
                <li><a href="#why" className="hover:text-red-600 transition font-semibold">Why It Matters</a></li>
                <li><a href="#features" className="hover:text-red-600 transition font-semibold">Features</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-black mb-3 text-slate-900">Resources</h4>
              <ul className="space-y-2 text-sm text-slate-700">
                <li><a href="/education" className="hover:text-red-600 transition font-semibold">Learning</a></li>
                <li><a href="/talking-points" className="hover:text-red-600 transition font-semibold">Resources</a></li>
                <li><a href="/directory" className="hover:text-red-600 transition font-semibold">Community</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-black mb-3 text-slate-900">Company</h4>
              <ul className="space-y-2 text-sm text-slate-700">
                <li><a href="/about" className="hover:text-red-600 transition font-semibold">About</a></li>
                <li><a href="/contact" className="hover:text-red-600 transition font-semibold">Contact</a></li>
                <li><a href="/privacy" className="hover:text-red-600 transition font-semibold">Privacy</a></li>
              </ul>
            </div>
          </div>
          <div className="border-t-2 border-red-600 pt-8 text-center text-slate-700 text-sm font-semibold">
            <p>© 2026 GA Issues. Community engagement platform. Politically neutral. For all Georgians.</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
