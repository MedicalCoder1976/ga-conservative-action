'use client'

import { Card, CardContent } from '@/components/ui/card'
import ActivityLogger from '@/components/ActivityLogger'
import GuestActivityLogger from '@/components/GuestActivityLogger'
import { createClient } from '@/lib/supabase/client'
import { useParams } from 'next/navigation'
import { useEffect, useState, Suspense } from 'react'
import Link from 'next/link'
import CountyElectionHistory from '@/components/CountyElectionHistory'
import CountyIntelligenceCard from '@/components/CountyIntelligenceCard'
import CountyFocusMap from '@/components/CountyFocusMap'
import VoterIssueHub from '@/components/VoterIssueHub'
import BadgeRow, { getCurrentBadge } from '@/components/BadgeRow'

interface CountyData {
  county: any
  election: any
  demographics: any
  polls: any[]
  user: any
  leaders: any[]
  talkingPoints: any[]
  drift: any
  electionHistory: any[]
  nonvoterEstimate: any
  electionTrends?: {
    total_votes_2016: number
    total_votes_2020: number
    total_votes_2024: number
    total_votes_2026: number
    votes_growth_pct: number
    dem_baseline_percent: number
    rep_baseline_percent: number
    dem_2020_percent: number
    rep_2020_percent: number
    dem_current_percent: number
    rep_current_percent: number
    margin_2016_pct: number
    margin_2020_pct: number
    margin_2024_pct: number
    margin_2026_pct: number
    margin_change_2016_2020_pct: number
    margin_change_2020_2024_pct: number
    margin_change_2016_2024_pct: number
    margin_change_2024_2026_pct: number
    margin_change_2016_2026_pct: number
    dem_change_2016_2020_pct: number
    dem_change_2020_2024_pct: number
    rep_change_2016_2020_pct: number
    rep_change_2020_2024_pct: number
    dem_change_2024_2026_pct: number
    dem_change_2016_2026_pct: number
    rep_change_2024_2026_pct: number
    rep_change_2016_2026_pct: number
    third_party_2016_pct: number
    third_party_2020_pct: number
    third_party_2024_pct: number
    dem_2026_percent: number
    rep_2026_percent: number
    third_party_2026_pct: number
  } | null
}

async function getCountyData(county: string, supabase: any) {
  if (!supabase) {
    return {
      county: null,
      election: null,
      demographics: null,
      polls: [],
      user: null,
      leaders: [],
      talkingPoints: [],
      drift: null,
      electionHistory: [],
      nonvoterEstimate: null,
    }
  }

  try {
    const {
      data: { user },
    } = await supabase.auth.getUser()

    const timeout = new Promise<never>((_, reject) => {
      window.setTimeout(() => reject(new Error('County data request timed out')), 8000)
    })

    const [countyRes, electionRes, demographicsRes, pollsRes, leadersRes, pointsRes, driftRes, historyRes, nonvoterRes] = await Promise.race([
      Promise.all([
      supabase
        .from('counties')
        .select('*')
        .eq('name', decodeURIComponent(county))
        .single(),
      supabase
        .from('county_voter_statistics')
        .select('*')
        .eq('county', decodeURIComponent(county))
        .eq('election_year', 2026)
        .maybeSingle()
        .then(async (res: { data: unknown | null }) => {
          if (res.data) return res
          return supabase
            .from('county_voter_statistics')
            .select('*')
            .eq('county', decodeURIComponent(county))
            .eq('election_year', 2024)
            .maybeSingle()
        }),
      supabase
        .from('demographics')
        .select('*')
        .eq('county', decodeURIComponent(county))
        .maybeSingle(),
      supabase
        .from('exit_polls')
        .select('*')
        .or(`county.eq.${decodeURIComponent(county)},county.is.null`)
        .order('id', { ascending: true }),
      supabase
        .from('party_leaders')
        .select('*')
        .or(`county.eq.${decodeURIComponent(county)},level.eq.state,level.eq.regional`)
        .order('level', { ascending: true })
        .order('title', { ascending: true }),
      supabase
        .from('talking_points')
        .select('*')
        .or(`county.eq.${decodeURIComponent(county)},county.is.null`)
        .eq('active', true)
        .order('date', { ascending: false })
        .limit(10),
      // Fetch drift data via API to bypass RLS
      fetch(`/api/county-drift?county=${encodeURIComponent(decodeURIComponent(county))}`).then(r => {
        if (!r.ok) {
          console.error(`Drift API returned ${r.status}:`, r.statusText)
          return { error: `HTTP ${r.status}` }
        }
        return r.json()
      }).catch(err => {
        console.error('Drift fetch error:', err)
        return { error: err.message }
      }),
      fetch(`/api/county-elections?county=${encodeURIComponent(decodeURIComponent(county))}`).then(r => {
        if (!r.ok) {
          console.error(`County elections API returned ${r.status}:`, r.statusText)
          return { error: `HTTP ${r.status}`, rows: [] }
        }
        return r.json()
      }).catch(err => {
        console.error('County elections fetch error:', err)
        return { error: err.message, rows: [] }
      }),
      fetch(`/api/county-nonvoters?county=${encodeURIComponent(decodeURIComponent(county))}`).then(r => {
        if (!r.ok) return { error: `HTTP ${r.status}` }
        return r.json()
      }).catch(err => ({ error: err.message })),
      ]),
      timeout,
    ])

    // Transform election data to include percentages
    let formattedElection = null
    if (electionRes.data) {
      const { democrat_votes, republican_votes, total_votes, election_year } = electionRes.data
      formattedElection = {
        ...electionRes.data,
        democrat_pct: (democrat_votes / total_votes * 100),
        republican_pct: (republican_votes / total_votes * 100),
        year: election_year,
      }
    }

    // Handle drift data - comes from API, so handle differently than Supabase responses
    let driftData = null
    if (driftRes && driftRes.county) {
      driftData = driftRes
    } else if (driftRes && driftRes.error) {
      console.log('Drift API error:', driftRes.error)
    }

    return {
      county: countyRes.data || null,
      election: formattedElection,
      demographics: demographicsRes.data || null,
      polls: pollsRes.data || [],
      user: user || null,
      leaders: leadersRes.data || [],
      talkingPoints: pointsRes.data || [],
      drift: driftData,
      electionHistory: historyRes.rows || [],
      nonvoterEstimate: nonvoterRes && !nonvoterRes.error ? nonvoterRes : null,
      electionTrends: driftData ? {
        total_votes_2016: driftData.total_votes_2016,
        total_votes_2020: driftData.total_votes_2020,
        total_votes_2024: driftData.total_votes_2024,
        total_votes_2026: driftData.total_votes_2026,
        votes_growth_pct: driftData.votes_growth_pct,
        dem_baseline_percent: driftData.dem_baseline_percent,
        rep_baseline_percent: driftData.rep_baseline_percent,
        dem_2020_percent: driftData.dem_2020_percent,
        rep_2020_percent: driftData.rep_2020_percent,
        dem_current_percent: driftData.dem_current_percent,
        rep_current_percent: driftData.rep_current_percent,
        margin_2016_pct: driftData.margin_2016_pct,
        margin_2020_pct: driftData.margin_2020_pct,
        margin_2024_pct: driftData.margin_2024_pct,
        margin_2026_pct: driftData.margin_2026_pct,
        margin_change_2016_2020_pct: driftData.margin_change_2016_2020_pct,
        margin_change_2020_2024_pct: driftData.margin_change_2020_2024_pct,
        margin_change_2016_2024_pct: driftData.margin_change_2016_2024_pct,
        margin_change_2024_2026_pct: driftData.margin_change_2024_2026_pct,
        margin_change_2016_2026_pct: driftData.margin_change_2016_2026_pct,
        dem_change_2016_2020_pct: driftData.dem_change_2016_2020_pct,
        dem_change_2020_2024_pct: driftData.dem_change_2020_2024_pct,
        rep_change_2016_2020_pct: driftData.rep_change_2016_2020_pct,
        rep_change_2020_2024_pct: driftData.rep_change_2020_2024_pct,
        dem_change_2024_2026_pct: driftData.dem_change_2024_2026_pct,
        dem_change_2016_2026_pct: driftData.dem_change_2016_2026_pct,
        rep_change_2024_2026_pct: driftData.rep_change_2024_2026_pct,
        rep_change_2016_2026_pct: driftData.rep_change_2016_2026_pct,
        third_party_2016_pct: driftData.third_party_2016_pct,
        third_party_2020_pct: driftData.third_party_2020_pct,
        third_party_2024_pct: driftData.third_party_2024_pct,
        dem_2026_percent: driftData.dem_2026_percent,
        rep_2026_percent: driftData.rep_2026_percent,
        third_party_2026_pct: driftData.third_party_2026_pct,
      } : null,
    }
  } catch (error) {
    console.error('Error fetching county data:', error)
    return {
      county: null,
      election: null,
      demographics: null,
      polls: [],
      user: null,
      leaders: [],
      talkingPoints: [],
      drift: null,
      electionTrends: null,
      electionHistory: [],
      nonvoterEstimate: null,
    }
  }
}

export default function CountyDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900 p-4 sm:p-6 lg:p-8">
          <div className="max-w-6xl mx-auto">
            <Card>
              <CardContent className="pt-6">
                <p className="text-center text-slate-500">Loading...</p>
              </CardContent>
            </Card>
          </div>
        </div>
      }
    >
      <CountyDashboardContent />
    </Suspense>
  )
}

function CountyDashboardContent() {
  const params = useParams()
  const county = params.county as string
  const decodedCounty = decodeURIComponent(county)
  const [data, setData] = useState<CountyData>({
    county: null,
    election: null,
    demographics: null,
    polls: [],
    user: null,
    leaders: [],
    talkingPoints: [],
    drift: null,
    electionHistory: [],
    nonvoterEstimate: null,
    electionTrends: null,
  })
  const [loading, setLoading] = useState(true)
  const [showIntel, setShowIntel] = useState(true)
  const [supabase] = useState(() => createClient())

  const refreshCountyData = async () => {
    const result = await getCountyData(decodedCounty, supabase)
    setData(result)
  }

  useEffect(() => {
    const fetchData = async () => {
      try {
        const result = await getCountyData(decodedCounty, supabase)
        setData(result)
      } catch (err) {
        console.error('Error fetching data:', err)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [decodedCounty, supabase])

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-900 to-slate-800 p-4">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-center h-96">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600 mx-auto mb-4"></div>
              <p className="text-slate-300 font-semibold">Loading game data...</p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const { county: countyData, election, polls } = data
  const score = countyData?.activity_score ?? 0

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-red-950/10 to-slate-900 text-white">
      {/* Header */}
      <header className="border-b border-red-500/40 bg-gradient-to-r from-red-950/70 via-slate-900/95 to-red-950/70 backdrop-blur sticky top-0 z-50 shadow-2xl shadow-red-900/30">
        <div className="container mx-auto px-4 py-3 flex justify-between items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-red-600 to-red-800 text-2xl shadow-lg shadow-red-900/60">
              🗺️
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.22em] text-red-300">Georgia Campaign</p>
              <h1 className="text-2xl font-black leading-tight text-white">{decodedCounty} County</h1>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="rounded-xl border border-amber-400/40 bg-amber-950/40 px-4 py-2 text-center shadow-inner">
              <p className="text-[10px] font-black uppercase tracking-widest text-amber-400">Score</p>
              <p className="text-xl font-black text-amber-300">{score} <span className="text-sm font-bold">pts</span></p>
            </div>
            <Link href="/" className="rounded-lg border border-red-500/60 bg-red-600 px-4 py-2 font-black text-white transition hover:bg-red-500 shadow-lg shadow-red-900/40">
              ← Map
            </Link>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <section className="mb-6 rounded-xl border-2 border-indigo-500/50 bg-gradient-to-r from-indigo-950/40 via-slate-900 to-red-950/30 p-5">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.22em] text-indigo-300">County turn planner</p>
              <h2 className="mt-1 text-xl font-black text-white">{decodedCounty} Campaign Turn</h2>
              <p className="mt-1 text-xs text-slate-300">Complete these in order for fastest score growth and issue coverage.</p>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <a href="#county-mission" className="rounded-lg border border-red-500/60 bg-red-950/30 px-3 py-2 text-center text-xs font-black text-red-100 hover:bg-red-900/30 transition">🚩 Report</a>
              <a href="#county-mission" className="rounded-lg border border-green-500/60 bg-green-950/30 px-3 py-2 text-center text-xs font-black text-green-100 hover:bg-green-900/30 transition">🤝 Contact</a>
              <a href="#county-intel" className="rounded-lg border border-blue-500/60 bg-blue-950/30 px-3 py-2 text-center text-xs font-black text-blue-100 hover:bg-blue-900/30 transition">📊 Learn</a>
            </div>
          </div>
        </section>

        <section aria-label="County listening campaign" className="mb-6 grid gap-3 sm:grid-cols-3">
          {[
            { icon: '🔍', label: 'Listen', detail: 'Choose or report a real voter issue', href: '#county-mission' },
            { icon: '🧠', label: 'Learn', detail: 'Review verified county and election data', href: '#county-intel' },
            { icon: '🏗️', label: 'Build', detail: 'Log contacts and notes to complete the mission', href: '#county-mission' },
          ].map((mission, index) => (
            <a
              key={mission.label}
              href={mission.href}
              className={`rounded-xl border-2 p-4 transition hover:-translate-y-0.5 ${
                index === 0
                  ? 'border-red-500/60 bg-red-950/30'
                  : index === 1
                    ? 'border-blue-500/60 bg-blue-950/30'
                    : 'border-amber-500/60 bg-amber-950/30'
              }`}
            >
              <div className="flex items-start gap-3">
                <span className="text-2xl">{mission.icon}</span>
                <div>
                  <p className="font-black text-white">{mission.label}</p>
                  <p className="mt-1 text-xs leading-5 text-slate-300">{mission.detail}</p>
                </div>
              </div>
            </a>
          ))}
        </section>

        <section
          aria-label={`${decodedCounty} County at a glance`}
          className="mb-6 rounded-xl border-2 border-blue-500/30 bg-slate-900/70 p-5"
        >
          <h2 className="text-lg font-black text-white">{decodedCounty} County at a glance</h2>
          <p className="mt-2 text-sm leading-6 text-slate-300">
            {decodedCounty} County, Georgia, includes election trends and county-level demographic information when available.
            This page also shows community-reported local issues and tools for logging voter conversations and notes.
          </p>
        </section>

        {/* County command center */}
        <section className="mb-8 grid gap-6 lg:grid-cols-[1.45fr_.55fr]">
          <div className="overflow-hidden rounded-xl border-2 border-slate-600/50 bg-slate-800/60">
            <div className="flex items-center justify-between border-b border-slate-700 px-5 py-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-red-400">Campaign territory</p>
                <h2 className="mt-1 text-xl font-black text-white">{decodedCounty} County</h2>
                <p className="mt-1 text-xs text-slate-400">{decodedCounty} County, Georgia</p>
              </div>
              <span className="rounded-full bg-red-500/15 px-3 py-1 text-xs font-bold text-red-300">
                {score} activity pts
              </span>
            </div>
            <CountyFocusMap county={decodedCounty} activityScore={score} />
          </div>

          <aside className="flex flex-col gap-4">
            {data.user ? (
              <div className="rounded-xl border-2 border-amber-400/60 bg-gradient-to-br from-amber-950/40 via-slate-900 to-slate-800 p-5 shadow-xl shadow-amber-900/20">
                <div className="mb-4 flex items-center gap-2">
                  <span className="text-2xl">⚡</span>
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-400">Your campaign</p>
                    <h2 className="text-lg font-black text-white">{decodedCounty} County</h2>
                  </div>
                </div>
                {/* Score + current badge */}
                <div className="flex items-center gap-3">
                  <div className="flex-1 rounded-xl border border-amber-500/30 bg-amber-950/40 p-3 text-center">
                    <p className="text-5xl font-black text-amber-300">{score}</p>
                    <p className="mt-1 text-[10px] font-black uppercase tracking-widest text-amber-500">pts</p>
                  </div>
                  <div className={`rounded-xl border-2 p-3 text-center ${getCurrentBadge(score).color}`}>
                    <p className="text-3xl leading-none">{getCurrentBadge(score).emoji}</p>
                    <p className={`mt-1 text-[10px] font-black leading-tight ${getCurrentBadge(score).textColor}`}>
                      {getCurrentBadge(score).name}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border-2 border-amber-400/60 bg-gradient-to-br from-amber-950/40 via-slate-900 to-slate-800 p-5 shadow-xl shadow-amber-900/20">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">🎯</span>
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-400">How to play</p>
                    <h2 className="text-lg font-black text-white">Listening Campaign</h2>
                  </div>
                </div>
                <div className="mt-4 space-y-2">
                  {[
                    { step: '1', emoji: '🔍', title: 'Choose an issue', detail: 'Pick the concern voters are likely to care about.', color: 'border-red-500/40 bg-red-950/30 text-red-200', circle: 'bg-red-600' },
                    { step: '2', emoji: '🗣️', title: 'Talk to 3 voters', detail: 'Use the issue card as a conversation prompt.', color: 'border-amber-500/40 bg-amber-950/30 text-amber-200', circle: 'bg-amber-500' },
                    { step: '3', emoji: '📝', title: 'Capture 2 notes', detail: 'Record what people say in their own words.', color: 'border-green-500/40 bg-green-950/30 text-green-200', circle: 'bg-green-600' },
                  ].map(({ step, emoji, title, detail, color, circle }) => (
                    <div key={step} className={`flex gap-3 rounded-lg border p-3 ${color}`}>
                      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black text-white ${circle}`}>
                        {step}
                      </span>
                      <div>
                        <p className="text-sm font-black text-slate-100">{emoji} {title}</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-400">{detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <a
                  href="#county-mission"
                  className="mt-4 block rounded-lg bg-gradient-to-r from-amber-500 to-orange-400 px-4 py-3 text-center text-sm font-black text-slate-950 hover:from-amber-400 hover:to-orange-300 transition-all shadow-lg shadow-amber-900/40"
                >
                  🚀 Start this county&apos;s mission
                </a>
              </div>
            )}

            {!data.user && (
              <Link
                href={`/auth/login?returnTo=${encodeURIComponent(`/dashboard/${encodeURIComponent(decodedCounty)}`)}`}
                className="rounded-xl border-2 border-blue-400/60 bg-gradient-to-br from-blue-950/60 to-slate-900 px-5 py-4 text-center font-black text-blue-200 hover:border-blue-300 hover:bg-blue-900/40 transition shadow-lg"
              >
                🔐 Sign in to save your progress
              </Link>
            )}
          </aside>
        </section>

        <VoterIssueHub
          county={decodedCounty}
          userId={data.user?.id || null}
          onProgress={refreshCountyData}
        />


        <CountyElectionHistory
          county={decodedCounty}
          rows={data.electionHistory}
          nonvoterEstimate={data.nonvoterEstimate}
        />

        {data.nonvoterEstimate && (
          <section className="bg-gradient-to-br from-slate-800 to-slate-700 border-2 border-slate-600/50 rounded-xl p-8 mb-8">
            <h2 className="text-2xl font-black text-slate-100 mb-2">Estimated Non-Voters by Cycle</h2>
            <p className="text-sm text-slate-400 mb-6">
              Active registered voters minus certified ballots cast. 2024 uses Georgia EAVS active-voter data; 2026 uses the Georgia SOS active-voter report.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-slate-900/45 border border-slate-600 rounded-lg p-5">
                <p className="text-xs uppercase tracking-wide text-slate-400">2024 estimated non-voters</p>
                <p className="text-3xl font-black text-yellow-300 mt-2">
                  {data.nonvoterEstimate.estimated_nonvoters_2024.toLocaleString()}
                </p>
                <p className="text-xs text-slate-400 mt-2">
                  {data.nonvoterEstimate.active_registered_2024.toLocaleString()} active - {data.nonvoterEstimate.ballots_cast_2024.toLocaleString()} ballots
                </p>
                <p className="text-sm font-bold text-slate-200 mt-3">
                  {data.nonvoterEstimate.active_registered_2024 > 0
                    ? `${((data.nonvoterEstimate.ballots_cast_2024 / data.nonvoterEstimate.active_registered_2024) * 100).toFixed(1)}% active-voter turnout`
                    : 'Turnout unavailable'}
                </p>
                <div className="h-2 bg-slate-700 rounded-full overflow-hidden mt-2">
                  <div
                    className="h-full bg-yellow-400"
                    style={{ width: `${data.nonvoterEstimate.active_registered_2024 > 0 ? Math.min(100, (data.nonvoterEstimate.ballots_cast_2024 / data.nonvoterEstimate.active_registered_2024) * 100) : 0}%` }}
                  />
                </div>
              </div>
              <div className="bg-slate-900/45 border border-slate-600 rounded-lg p-5">
                <p className="text-xs uppercase tracking-wide text-slate-400">2026 estimated non-voters</p>
                <p className="text-3xl font-black text-yellow-300 mt-2">
                  {data.nonvoterEstimate.estimated_nonvoters_2026.toLocaleString()}
                </p>
                <p className="text-xs text-slate-400 mt-2">
                  {data.nonvoterEstimate.active_registered_2026.toLocaleString()} active - {data.nonvoterEstimate.ballots_cast_2026.toLocaleString()} ballots
                </p>
                <p className="text-sm font-bold text-slate-200 mt-3">
                  {data.nonvoterEstimate.active_registered_2026 > 0
                    ? `${((data.nonvoterEstimate.ballots_cast_2026 / data.nonvoterEstimate.active_registered_2026) * 100).toFixed(1)}% active-voter turnout`
                    : 'Turnout unavailable'}
                </p>
                <div className="h-2 bg-slate-700 rounded-full overflow-hidden mt-2">
                  <div
                    className="h-full bg-yellow-400"
                    style={{ width: `${data.nonvoterEstimate.active_registered_2026 > 0 ? Math.min(100, (data.nonvoterEstimate.ballots_cast_2026 / data.nonvoterEstimate.active_registered_2026) * 100) : 0}%` }}
                  />
                </div>
              </div>
              <div className="bg-slate-900/45 border border-slate-600 rounded-lg p-5">
                <p className="text-xs uppercase tracking-wide text-slate-400">2026 minus 2024</p>
                <p className={`text-3xl font-black mt-2 ${data.nonvoterEstimate.nonvoter_change_2026_minus_2024 >= 0 ? 'text-red-300' : 'text-green-300'}`}>
                  {data.nonvoterEstimate.nonvoter_change_2026_minus_2024 >= 0 ? '+' : ''}
                  {data.nonvoterEstimate.nonvoter_change_2026_minus_2024.toLocaleString()}
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-500 mt-5">
              Estimated non-voters are not the same as eligible residents who did not vote. This comparison uses active-registration counts and may change when newer certified registration snapshots are published.
            </p>
          </section>
        )}

        {/* Verified Presidential and 2026 Election Trends */}
        {data.electionTrends && (
          <div id="county-intel" className="bg-gradient-to-br from-slate-800 to-slate-700 border-2 border-slate-600/50 rounded-xl p-8 mb-8">
            <h2 className="text-2xl font-black text-slate-300 mb-2">📊 VERIFIED ELECTION TRENDS</h2>
            <p className="text-sm text-slate-400 mb-6">Verified county returns for 2016, 2020, 2024, and 2026</p>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[
                {
                  label: '2016 → 2020',
                  dem: data.electionTrends.dem_change_2016_2020_pct,
                  rep: data.electionTrends.rep_change_2016_2020_pct,
                  margin: data.electionTrends.margin_change_2016_2020_pct,
                },
                {
                  label: '2020 → 2024',
                  dem: data.electionTrends.dem_change_2020_2024_pct,
                  rep: data.electionTrends.rep_change_2020_2024_pct,
                  margin: data.electionTrends.margin_change_2020_2024_pct,
                },
                {
                  label: '2016 → 2024',
                  dem: data.drift.dem_drift_pct,
                  rep: data.drift.rep_drift_pct,
                  margin: data.electionTrends.margin_change_2016_2024_pct,
                },
                {
                  label: '2024 → 2026',
                  dem: data.electionTrends.dem_change_2024_2026_pct,
                  rep: data.electionTrends.rep_change_2024_2026_pct,
                  margin: data.electionTrends.margin_change_2024_2026_pct,
                },
                {
                  label: '2016 → 2026',
                  dem: data.electionTrends.dem_change_2016_2026_pct,
                  rep: data.electionTrends.rep_change_2016_2026_pct,
                  margin: data.electionTrends.margin_change_2016_2026_pct,
                },
              ].map((period) => (
                <div key={period.label} className="bg-slate-900/45 border border-slate-600 rounded-lg p-5">
                  <h3 className="font-bold text-yellow-400 mb-4">{period.label} drift</h3>
                  <div className="relative h-40 mb-4">
                    <div className="absolute inset-x-0 top-1/2 border-t-2 border-slate-400 z-10" />
                    <div className="absolute inset-x-0 top-0 bottom-1/2 flex items-end">
                      <div className="w-full">
                        <div className="flex items-center justify-between text-xs mb-2">
                          <span className="text-red-300">R</span>
                          <strong className="text-red-200">
                            {period.rep > 0 ? '+' : ''}{period.rep.toFixed(1)} pts
                          </strong>
                        </div>
                        <div className="h-8 bg-slate-700/70 rounded-t overflow-hidden">
                          <div
                            className="h-full bg-red-600"
                            style={{ width: `${Math.max(Math.min(Math.abs(period.rep) * 8, 100), 2)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                    <div className="absolute inset-x-0 top-1/2 bottom-0 flex items-start">
                      <div className="w-full pt-2">
                        <div className="h-8 bg-slate-700/70 rounded-b overflow-hidden">
                          <div
                            className="h-full bg-blue-600"
                            style={{ width: `${Math.max(Math.min(Math.abs(period.dem) * 8, 100), 2)}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-xs mt-2">
                          <span className="text-blue-300">D</span>
                          <strong className="text-blue-200">
                            {period.dem > 0 ? '+' : ''}{period.dem.toFixed(1)} pts
                          </strong>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="pt-3 border-t border-slate-700 flex justify-between text-sm">
                    <span className="text-slate-300">Net margin shift</span>
                    <strong className={period.margin >= 0 ? 'text-red-300' : 'text-blue-300'}>
                      {period.margin > 0 ? '+' : ''}{period.margin.toFixed(1)} pts
                      {' '}{period.margin >= 0 ? 'R' : 'D'}
                    </strong>
                  </div>
                </div>
              ))}
            </div>
            <p className="text-xs text-slate-500 mt-4">
              Red Republican change appears above zero; blue Democratic change appears below zero. Bar size represents absolute percentage-point change.
            </p>
          </div>
        )}


        {/* Quick action shortcuts */}
        <div className="mb-8 grid gap-4 sm:grid-cols-3">
          {[
            { emoji: '🗣️', label: 'Log a voter contact', color: 'border-green-500/50 bg-green-950/20 text-green-100 hover:bg-green-900/30', href: '#county-mission' },
            { emoji: '📝', label: 'Save a voter note', color: 'border-amber-500/50 bg-amber-950/20 text-amber-100 hover:bg-amber-900/30', href: '#county-mission' },
            { emoji: '🚩', label: 'Report a local issue', color: 'border-red-500/50 bg-red-950/20 text-red-100 hover:bg-red-900/30', href: '#county-mission' },
          ].map(({ emoji, label, color, href }) => (
            <a key={label} href={href} className={`flex items-center gap-3 rounded-xl border-2 px-5 py-4 font-black transition ${color}`}>
              <span className="text-2xl">{emoji}</span>
              <span>{label}</span>
            </a>
          ))}
        </div>

        {/* Intel Section (Collapsible) */}
        <div className="bg-gradient-to-br from-slate-800 to-slate-700 border-2 border-slate-600/50 rounded-xl p-8 mb-8">
          <button
            onClick={() => setShowIntel(!showIntel)}
            className="w-full flex justify-between items-center mb-6 hover:opacity-70 active:opacity-50 transition px-4 py-2 rounded cursor-pointer"
            type="button"
          >
            <h3 className="text-2xl font-black text-slate-300">📊 COUNTY INTEL</h3>
            <span className="text-3xl font-black text-slate-300" style={{ transition: 'transform 0.3s' }}>
              {showIntel ? '▼' : '▶'}
            </span>
          </button>

          {showIntel && (
            <div className="space-y-6 animate-in fade-in duration-300">
              <CountyIntelligenceCard county={decodedCounty} />

              {/* Election Results */}
              {election && (
                <div className="bg-slate-700/50 rounded-lg p-6 border-l-4 border-red-500">
                  <h4 className="font-bold text-red-400 mb-4">2024 Presidential Election Results</h4>
                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between mb-1">
                        <span>Republican</span>
                        <span className="font-bold text-red-400">{election.republican_pct.toFixed(1)}%</span>
                      </div>
                      <div className="w-full bg-slate-600 rounded-full h-3 overflow-hidden">
                        <div
                          className="h-full bg-red-600"
                          style={{ width: `${election.republican_pct}%` }}
                        ></div>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        {election.republican_votes.toLocaleString()} votes
                      </p>
                    </div>
                    <div>
                      <div className="flex justify-between mb-1">
                        <span>Democrat</span>
                        <span className="font-bold text-blue-400">{election.democrat_pct.toFixed(1)}%</span>
                      </div>
                      <div className="w-full bg-slate-600 rounded-full h-3 overflow-hidden">
                        <div
                          className="h-full bg-blue-600"
                          style={{ width: `${election.democrat_pct}%` }}
                        ></div>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        {election.democrat_votes.toLocaleString()} votes
                      </p>
                    </div>
                  </div>
                  {election.republican_votes && election.democrat_votes && (
                    <div className="mt-6 bg-yellow-900/30 border border-yellow-600/50 rounded-lg p-4">
                      <p className="text-sm font-bold text-yellow-300">
                        🎯 Votes to Flip County: {Math.round((election.democrat_votes + 1 - election.republican_votes) / 1000) * 1000}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Exit Polls */}
              {polls.length > 0 && (
                <div className="bg-slate-700/50 rounded-lg p-6 border-l-4 border-purple-500">
                  <h4 className="font-bold text-purple-400 mb-4">Voter Priorities</h4>
                  <div className="space-y-4">
                    {polls.slice(0, 3).map((poll, idx) => (
                      <div key={idx} className="bg-slate-600/30 rounded p-3">
                        <p className="font-bold text-sm mb-2">{poll.question}</p>
                        <div className="text-xs space-y-1">
                          <div className="flex justify-between text-slate-300">
                            <span>Rep: {poll.party_split?.split(',')[0]?.trim() || 'N/A'}</span>
                            <span>Dem: {poll.party_split?.split(',')[1]?.trim() || 'N/A'}</span>
                          </div>
                          <p className="text-slate-400 text-xs">{poll.source || '2024 Exit Poll'}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Party & County Leadership */}
              {data.leaders.length > 0 && (
                <div className="bg-slate-700/50 rounded-lg p-6 border-l-4 border-orange-500">
                  <h4 className="font-bold text-orange-400 mb-4">👥 Party & County Leadership</h4>
                  <div className="space-y-4">
                    {data.leaders.map((leader: any, idx: number) => (
                      <div key={idx} className="bg-slate-600/30 rounded p-4 border-l-2 border-orange-400">
                        <div className="flex justify-between items-start mb-2">
                          <div>
                            <p className="font-bold text-white">{leader.name}</p>
                            <p className="text-sm text-orange-300">{leader.title}</p>
                            <p className="text-xs text-slate-400 capitalize mt-1">
                              {leader.level}{leader.district ? ` (${leader.district})` : ''}
                            </p>
                          </div>
                        </div>
                        {(leader.contact_email || leader.contact_phone) && (
                          <div className="text-xs space-y-1 mt-3 pt-3 border-t border-slate-500">
                            {leader.contact_email && (
                              <p className="text-slate-300">
                                <span className="text-slate-400">Email: </span>
                                <a href={`mailto:${leader.contact_email}`} className="text-blue-400 hover:underline">
                                  {leader.contact_email}
                                </a>
                              </p>
                            )}
                            {leader.contact_phone && (
                              <p className="text-slate-300">
                                <span className="text-slate-400">Phone: </span>
                                <a href={`tel:${leader.contact_phone}`} className="text-blue-400 hover:underline">
                                  {leader.contact_phone}
                                </a>
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Talking Points & Social Media Shares */}
              {data.talkingPoints.length > 0 && (
                <div className="bg-slate-700/50 rounded-lg p-6 border-l-4 border-cyan-500">
                  <h4 className="font-bold text-cyan-400 mb-4">💬 Talking Points & Share Content</h4>
                  <div className="space-y-4">
                    {data.talkingPoints.map((point: any, idx: number) => (
                      <div key={idx} className="bg-slate-600/30 rounded p-4 border-l-2 border-cyan-400">
                        <div className="mb-3">
                          <p className="font-bold text-white text-base">{point.title}</p>
                          <p className="text-sm text-slate-300 mt-2">{point.content}</p>
                          <p className="text-xs text-slate-400 mt-2">
                            <span className="text-cyan-300">Source:</span> {point.source}
                          </p>
                          {point.cadence && (
                            <p className="text-xs text-slate-400 mt-1">
                              <span className="bg-cyan-900/50 px-2 py-1 rounded text-cyan-300">
                                {point.cadence}
                              </span>
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-slate-500">
                          <button
                            onClick={() => {
                              const text = `${point.title}\n\n${point.content}\n\nSource: ${point.source}`;
                              navigator.clipboard.writeText(text);
                              alert('Copied to clipboard!');
                            }}
                            className="text-xs px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded font-semibold transition flex items-center gap-1"
                          >
                            📋 Copy
                          </button>
                          <a
                            href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.href)}&quote=${encodeURIComponent(point.title)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded font-semibold transition flex items-center gap-1"
                          >
                            👍 Facebook
                          </a>
                          <a
                            href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(point.title)} - ${encodeURIComponent(point.content)}&url=${encodeURIComponent(window.location.href)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs px-3 py-2 bg-sky-500 hover:bg-sky-600 text-white rounded font-semibold transition flex items-center gap-1"
                          >
                            𝕏 Post
                          </a>
                          <a
                            href={`https://api.whatsapp.com/send?text=${encodeURIComponent(point.title + ' ' + point.content + ' ' + window.location.href)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs px-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded font-semibold transition flex items-center gap-1"
                          >
                            💬 WhatsApp
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            </div>
          )}
        </div>
        <div id="log-activity" className="bg-gradient-to-br from-slate-800 to-slate-700 border-2 border-slate-600/50 rounded-xl p-8 mb-8">
          <h3 className="text-2xl font-black text-green-400 mb-6">✍️ LOG ACTIVITY</h3>
          {data.user ? (
            <ActivityLogger
              userId={data.user.id}
              county={decodedCounty}
              onSuccess={refreshCountyData}
            />
          ) : (
            <GuestActivityLogger
              county={decodedCounty}
              onActivityLogged={refreshCountyData}
            />
          )}
        </div>

        {/* Remove the separate login prompt card - it's now integrated above */}
      </div>
    </div>
  )
}

