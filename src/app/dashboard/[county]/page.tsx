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
    <div className="min-h-screen bg-gradient-to-b from-slate-900 to-slate-800 text-white">
      {/* Header */}
      <header className="border-b border-red-600/50 bg-slate-900/80 backdrop-blur sticky top-0 z-50 shadow-lg">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-black text-white">{decodedCounty}</h1>
            <p className="text-red-400 font-bold">Score: {score} points</p>
          </div>
          <Link href="/" className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-bold transition">
            ← Back to Map
          </Link>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8 max-w-4xl">
        {/* County command center */}
        <section className="mb-8 grid gap-6 lg:grid-cols-[1.45fr_.55fr]">
          <div className="overflow-hidden rounded-xl border-2 border-slate-600/50 bg-slate-800/60">
            <div className="flex items-center justify-between border-b border-slate-700 px-5 py-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-red-400">Campaign territory</p>
                <h2 className="mt-1 text-xl font-black text-white">{decodedCounty} County</h2>
                <p className="mt-1 text-xs text-slate-400">Your local concerns become activity flags here.</p>
              </div>
              <span className="rounded-full bg-red-500/15 px-3 py-1 text-xs font-bold text-red-300">
                {score} activity pts
              </span>
            </div>
            <CountyFocusMap county={decodedCounty} activityScore={score} />
          </div>

          <aside className="flex flex-col gap-4">
            <div className="rounded-xl border-2 border-amber-500/60 bg-gradient-to-br from-slate-800 to-slate-700 p-5">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-300">How to play</p>
              <h2 className="mt-1 text-xl font-black text-white">Build a listening campaign</h2>
              <div className="mt-4 space-y-3">
                {[
                  ['1', 'Choose an issue', 'Start with the concern voters are most likely to discuss.'],
                  ['2', 'Talk to 3 voters', 'Use the issue card as a conversation prompt.'],
                  ['3', 'Capture 2 notes', 'Record what people actually say, in their own words.'],
                ].map(([step, title, detail]) => (
                  <div key={step} className="flex gap-3 rounded-lg border border-slate-600 bg-slate-900/50 p-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-400 text-xs font-black text-slate-950">
                      {step}
                    </span>
                    <div>
                      <p className="text-sm font-black text-slate-100">{title}</p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-400">{detail}</p>
                    </div>
                  </div>
                ))}
              </div>
              <a
                href="#county-mission"
                className="mt-4 block rounded-lg bg-amber-400 px-4 py-3 text-center text-sm font-black text-slate-950 hover:bg-amber-300 transition"
              >
                Open this county&apos;s mission
              </a>
            </div>

            {!data.user && (
              <Link
                href={`/auth/login?returnTo=${encodeURIComponent(`/dashboard/${encodeURIComponent(decodedCounty)}`)}`}
                className="rounded-xl border-2 border-blue-500/60 bg-blue-950/40 px-5 py-4 text-center font-bold text-blue-100 hover:bg-blue-900/50 transition"
              >
                Sign in to save tasks and wins
              </Link>
            )}
          </aside>
        </section>

        <VoterIssueHub
          county={decodedCounty}
          userId={data.user?.id || null}
          onProgress={refreshCountyData}
        />

        {/* Voter Drift Progress */}
        <div className="bg-gradient-to-br from-slate-800 to-slate-700 border-2 border-slate-600/50 rounded-xl p-8 mb-8">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between mb-6">
            <div>
              <h2 className="text-2xl font-black text-slate-100">📊 ELECTION DRIFT</h2>
              <p className="text-sm text-slate-400">Change in presidential vote share—not total votes</p>
            </div>
            <p className="text-xs text-slate-500">Percentage-point change</p>
          </div>

          {data.electionTrends ? (
            <div className="space-y-6">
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
                <div key={period.label} className="bg-slate-900/45 rounded-lg border border-slate-600 p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-black text-slate-100">{period.label}</h3>
                    <span className={period.margin >= 0 ? 'text-red-300' : 'text-blue-300'}>
                      {period.margin > 0 ? '+' : ''}{period.margin.toFixed(1)} pts {period.margin >= 0 ? 'R' : 'D'} margin
                    </span>
                  </div>
                  <div className="grid grid-cols-[34px_1fr_74px] items-center gap-2">
                    <span className="text-right font-black text-red-300">R</span>
                    <div className="h-6 rounded-t bg-slate-950 overflow-hidden flex items-center">
                      <div
                        className="h-full bg-red-600"
                        style={{ width: `${Math.max(Math.min(Math.abs(period.rep) * 10, 100), 2)}%` }}
                      />
                    </div>
                    <strong className="text-right text-red-200">
                      {period.rep > 0 ? '+' : ''}{period.rep.toFixed(1)}
                    </strong>
                    <span className="text-right font-black text-blue-300">D</span>
                    <div className="h-6 rounded-b bg-slate-950 overflow-hidden flex items-center">
                      <div
                        className="h-full bg-blue-600"
                        style={{ width: `${Math.max(Math.min(Math.abs(period.dem) * 10, 100), 2)}%` }}
                      />
                    </div>
                    <strong className="text-right text-blue-200">
                      {period.dem > 0 ? '+' : ''}{period.dem.toFixed(1)}
                    </strong>
                  </div>
                  <div className="h-px bg-slate-400 mt-2" />
                  <p className="text-[11px] text-slate-500 mt-2">
                    Positive values are gains in that party&apos;s vote share; negative values are losses.
                  </p>
                </div>
              ))}

            </div>
          ) : (
            <div className="bg-slate-700/50 rounded-lg p-6 text-center text-slate-400">
              <p>No drift data available yet. Check back after running the voter analysis setup.</p>
            </div>
          )}
        </div>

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
          <div className="bg-gradient-to-br from-slate-800 to-slate-700 border-2 border-slate-600/50 rounded-xl p-8 mb-8">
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


        {/* Today's Mission */}
        <div className="grid md:grid-cols-2 gap-8 mb-8">
          <div className="bg-gradient-to-br from-slate-800 to-slate-700 border-2 border-yellow-600/50 rounded-xl p-8">
            <div className="mb-6 flex items-end justify-between gap-3">
              <h3 className="text-2xl font-black text-yellow-400">📋 TODAY'S ACTIONS</h3>
              <span className="text-xs font-bold text-slate-400">Log verified work</span>
            </div>
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => document.getElementById('log-activity')?.scrollIntoView({ behavior: 'smooth' })}
                className="w-full bg-slate-700/50 rounded-lg p-4 hover:bg-slate-700 transition cursor-pointer border-l-4 border-blue-500 text-left"
              >
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-bold">Canvas 5 Doors</p>
                    <p className="text-sm text-slate-400">Talk to voters face-to-face</p>
                  </div>
                  <span className="bg-yellow-500 text-slate-900 px-3 py-1 rounded font-bold">+10 pts</span>
                </div>
              </button>
              <button
                type="button"
                onClick={() => document.getElementById('log-activity')?.scrollIntoView({ behavior: 'smooth' })}
                className="w-full bg-slate-700/50 rounded-lg p-4 hover:bg-slate-700 transition cursor-pointer border-l-4 border-green-500 text-left"
              >
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-bold">Share 3 Social Posts</p>
                    <p className="text-sm text-slate-400">Spread the message online</p>
                  </div>
                  <span className="bg-yellow-500 text-slate-900 px-3 py-1 rounded font-bold">+5 pts</span>
                </div>
              </button>
              <button
                type="button"
                onClick={() => document.getElementById('log-activity')?.scrollIntoView({ behavior: 'smooth' })}
                className="w-full bg-slate-700/50 rounded-lg p-4 hover:bg-slate-700 transition cursor-pointer border-l-4 border-purple-500 text-left"
              >
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-bold">Make 10 Calls</p>
                    <p className="text-sm text-slate-400">Phone banking</p>
                  </div>
                  <span className="bg-yellow-500 text-slate-900 px-3 py-1 rounded font-bold">+8 pts</span>
                </div>
              </button>
            </div>
          </div>

          {/* Quick Stats */}
          <div className="space-y-4">
            <div className="bg-gradient-to-br from-red-900/40 to-red-800/40 border-2 border-red-600/50 rounded-xl p-6">
              <div className="text-4xl font-black text-red-400 mb-2">{score}</div>
              <p className="text-red-300 font-bold">Your County Score</p>
            </div>
          </div>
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

