'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

interface VoterIssue {
  id: string
  concern_topic: string
  description?: string
  what_they_say?: string
  resolution_suggestion?: string
  mention_count?: number
  community_reports?: number
  county_outreach?: number
  county_feedback?: number
  my_county_outreach?: number
  my_county_feedback?: number
  level?: 'local' | 'state' | 'national'
  county?: string | null
  source_type?: string
  citation_title?: string | null
  citation_url?: string | null
  left_perspective?: string
  center_right_perspective?: string
  perspective_disclaimer?: string
  source_status?: string
  source_checked_at?: string | null
}

interface VoterIssueHubProps {
  county: string
  userId: string | null
  onProgress?: () => void | Promise<void>
}

const engagementRanks = [
  { min: 0, name: 'New Neighbor' },
  { min: 50, name: 'Issue Spotter' },
  { min: 150, name: 'Community Advocate' },
  { min: 300, name: 'Precinct Organizer' },
  { min: 600, name: 'County Connector' },
  { min: 1200, name: 'County Champion' },
  { min: 2500, name: 'Georgia Trailblazer' },
]

const getEngagementRank = (points: number) =>
  [...engagementRanks].reverse().find((rank) => points >= rank.min) || engagementRanks[0]

export default function VoterIssueHub({ county, userId, onProgress }: VoterIssueHubProps) {
  const [activeUserId, setActiveUserId] = useState<string | null>(userId)
  const [issues, setIssues] = useState<VoterIssue[]>([])
  const [priorities, setPriorities] = useState<Record<string, number>>({})
  const [selectedIssue, setSelectedIssue] = useState<string | null>(null)
  const [newIssue, setNewIssue] = useState('')
  const [newIssueDetails, setNewIssueDetails] = useState('')
  const [nextContactDate, setNextContactDate] = useState('')
  const [contactMade, setContactMade] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [contactName, setContactName] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState<string | null>(null)
  const [engagement, setEngagement] = useState<{
    points: number
    countyRank: number | null
    stateRank: number | null
  }>({ points: 0, countyRank: null, stateRank: null })

  useEffect(() => {
    const supabase = createClient()
    let active = true

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (active) setActiveUserId(user?.id || userId)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setActiveUserId(session?.user.id || null)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [userId])

  useEffect(() => {
    if (!activeUserId) {
      return
    }

    let active = true
    const supabase = createClient()
    Promise.all([
      supabase.from('profiles').select('id,county,points').eq('id', activeUserId).maybeSingle(),
      supabase.from('profiles').select('id,county,points').eq('county', county).order('points', { ascending: false }),
      supabase.from('profiles').select('id,points').order('points', { ascending: false }),
    ]).then(([profileResult, countyResult, stateResult]) => {
      if (!active) return
      const points = profileResult.data?.points || 0
      const countyProfiles = countyResult.data || []
      const stateProfiles = stateResult.data || []
      const countyRank = countyProfiles.findIndex((profile) => profile.id === activeUserId)
      const stateRank = stateProfiles.findIndex((profile) => profile.id === activeUserId)
      setEngagement({
        points,
        countyRank: countyRank >= 0 ? countyRank + 1 : null,
        stateRank: stateRank >= 0 ? stateRank + 1 : null,
      })
    }).catch(() => {
      if (active) setEngagement({ points: 0, countyRank: null, stateRank: null })
    })

    return () => {
      active = false
    }
  }, [county, activeUserId])

  const loadIssues = async () => {
    setLoading(true)
    try {
      const response = await fetch(`/api/concerns?county=${encodeURIComponent(county)}`)
      if (!response.ok) throw new Error('Failed to load voter concerns')
      const data = await response.json()
      if (data.user_id) setActiveUserId(data.user_id)
      setIssues(data.issues || [])
      const ranked: Record<string, number> = {}
      for (const priority of data.priorities || []) ranked[priority.concern_id] = priority.rank
      setPriorities(ranked)
    } catch {
      setIssues([])
    } finally {
      setLoading(false)
    }
    await onProgress?.()
  }

  useEffect(() => {
    let active = true
    fetch(`/api/concerns?county=${encodeURIComponent(county)}`)
      .then(async (response) => {
        if (!response.ok) throw new Error('Failed to load voter concerns')
        return response.json()
      })
      .then((data) => {
        if (!active) return
        if (data.user_id) setActiveUserId(data.user_id)
        setIssues(data.issues || [])
        const ranked: Record<string, number> = {}
        for (const priority of data.priorities || []) ranked[priority.concern_id] = priority.rank
        setPriorities(ranked)
      })
      .catch(() => {
        if (active) setIssues([])
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [county])

  const submitAction = async (action: Record<string, unknown>) => {
    const response = await fetch('/api/concerns', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ county, ...action }),
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Unable to save')
    return data
  }

  const rankIssue = async (concernId: string, rankDelta: number) => {
    if (!activeUserId) return
    const currentRank = priorities[concernId]
    const nextRank = currentRank
      ? Math.max(1, Math.min(20, currentRank + rankDelta))
      : 1
    setPriorities((current) => ({ ...current, [concernId]: nextRank }))
    setStatus('Priority saved')
    try {
      await submitAction({ action: 'rank', concern_id: concernId, rank: nextRank })
      await loadIssues()
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Unable to save priority')
    }
  }

  const addIssue = async () => {
    if (!activeUserId) return
    if (newIssue.trim().length < 3) {
      setStatus('Enter an issue title')
      return
    }
    try {
      await submitAction({
        action: 'add_issue',
        topic: newIssue.trim(),
        description: newIssueDetails.trim(),
        what_they_say: newIssueDetails.trim(),
        next_contact_date: nextContactDate || null,
        contact_made: contactMade,
      })
      setNewIssue('')
      setNewIssueDetails('')
      setNextContactDate('')
      setContactMade(false)
      setStatus(contactMade
        ? 'Issue and completed contact logged. 25 points awarded; the county flag refreshes daily.'
        : `Issue added to ${county} County. The county map flag will update in the next daily refresh.`)
      await loadIssues()
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Unable to add issue')
    }
  }

  const logOutreach = async (concernId: string) => {
    if (!activeUserId) return
    try {
      await submitAction({
        action: 'outreach',
        concern_id: concernId,
        activity_type: 'Voter conversation',
        contact_name: contactName.trim(),
        feedback: feedback.trim(),
      })
      setContactName('')
      setFeedback('')
      setMessage('')
      setStatus('Voter contact and issue mention logged')
      await loadIssues()
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Unable to log outreach')
    }
  }

  const logFeedback = async (concernId: string) => {
    if (!activeUserId) return
    if (feedback.trim().length < 3) {
      setStatus('Enter voter feedback')
      return
    }
    try {
      await submitAction({ action: 'feedback', concern_id: concernId, feedback: feedback.trim() })
      setFeedback('')
      setStatus('Voter feedback captured')
      await loadIssues()
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Unable to capture feedback')
    }
  }

  const logEngagementMetric = async (action: 'education' | 'share' | 'referral') => {
    if (!activeUserId) return
    try {
      await submitAction({ action, metadata: { source: 'voter_issue_hub' } })
      const labels = { education: 'Education completed', share: 'Issue shared', referral: 'Referral logged' }
      setStatus(`${labels[action]} and points added`)
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Unable to log metric')
    }
  }

  const rankedCount = Object.keys(priorities).length
  const featuredIssue = issues.find((issue) => issue.id === selectedIssue)
    || issues.find((issue) => priorities[issue.id])
    || issues[0]
  const outreachCount = issues.reduce((total, issue) => total + (issue.my_county_outreach || 0), 0)
  const feedbackCount = issues.reduce((total, issue) => total + (issue.my_county_feedback || 0), 0)
  const missionSteps = [
    { label: 'Choose a voter issue', complete: rankedCount > 0 },
    { label: 'Talk with 3 voters', complete: outreachCount >= 3, progress: `${Math.min(outreachCount, 3)}/3` },
    { label: 'Capture 2 voter notes', complete: feedbackCount >= 2, progress: `${Math.min(feedbackCount, 2)}/2` },
  ]
  const completedSteps = missionSteps.filter((step) => step.complete).length
  const missionPercent = Math.round((completedSteps / missionSteps.length) * 100)

  const startMission = async () => {
    if (!featuredIssue) {
      setStatus('Add the first local issue to start this county mission')
      return
    }
    setSelectedIssue(featuredIssue.id)
    if (!priorities[featuredIssue.id]) {
      await rankIssue(featuredIssue.id, 0)
    }
    document.getElementById(`issue-${featuredIssue.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  return (
    <section id="county-mission" className="mb-8 rounded-xl border-2 border-amber-500/60 bg-gradient-to-br from-slate-800 to-slate-700 p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-300">County campaign</p>
          <h2 className="mt-1 text-2xl font-black text-white">{county} Listening Campaign</h2>
          <p className="mt-1 text-sm text-slate-300">Choose one concern, listen to voters, and turn what you hear into county progress.</p>
        </div>
        <span className="rounded-full border border-amber-400/50 bg-amber-950/40 px-3 py-1 text-xs font-black text-amber-200">
          {completedSteps === missionSteps.length ? 'Mission complete' : `${missionPercent}% complete`}
        </span>
      </div>

      {status && (
        <div className="mt-4 rounded-lg border border-amber-500/40 bg-amber-950/30 px-4 py-3 text-sm font-bold text-amber-100">
          {status}
        </div>
      )}

      {activeUserId && (
        <div className="mt-4 rounded-xl border border-amber-400/30 bg-slate-950/45 p-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-amber-300">Mission objective</p>
              <p className="mt-1 font-black text-white">Listen to three voters and capture two useful notes.</p>
              <p className="mt-1 text-xs text-slate-400">
                {getEngagementRank(engagement.points).name} · {engagement.points} points
                {engagement.countyRank ? ` · #${engagement.countyRank} in ${county}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={startMission}
              className="shrink-0 rounded-lg bg-amber-400 px-5 py-3 text-sm font-black text-slate-950 hover:bg-amber-300 transition"
            >
              {completedSteps === missionSteps.length ? 'Review mission' : rankedCount > 0 ? 'Continue mission' : 'Start mission'}
            </button>
          </div>
          <div className="mt-4 h-3 overflow-hidden rounded-full bg-slate-800" aria-label={`Mission ${missionPercent}% complete`}>
            <div className="h-full rounded-full bg-amber-400 transition-all" style={{ width: `${missionPercent}%` }} />
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            {missionSteps.map((step, index) => (
              <div key={step.label} className={`rounded-lg border p-3 ${step.complete ? 'border-green-500/50 bg-green-950/20' : 'border-slate-700 bg-slate-900/50'}`}>
                <div className="flex items-center gap-2">
                  <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-black ${step.complete ? 'bg-green-500 text-slate-950' : 'bg-slate-700 text-slate-200'}`}>
                    {step.complete ? '✓' : index + 1}
                  </span>
                  <p className="text-xs font-bold text-slate-100">{step.label}</p>
                  {step.progress && <span className="ml-auto text-xs font-black text-amber-200">{step.progress}</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeUserId && (
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          <button type="button" onClick={() => logEngagementMetric('education')} className="rounded border border-slate-600 px-3 py-2 font-bold text-slate-300 hover:border-cyan-400 hover:text-cyan-100">
            Study the issue +15
          </button>
          <button type="button" onClick={() => logEngagementMetric('share')} className="rounded border border-slate-600 px-3 py-2 font-bold text-slate-300 hover:border-green-400 hover:text-green-100">
            Share an issue +5
          </button>
          <button type="button" onClick={() => logEngagementMetric('referral')} className="rounded border border-slate-600 px-3 py-2 font-bold text-slate-300 hover:border-purple-400 hover:text-purple-100">
            Refer a voter +25
          </button>
        </div>
      )}

      {!activeUserId && (
        <Link
          href={`/auth/login?returnTo=${encodeURIComponent(`/dashboard/${encodeURIComponent(county)}`)}`}
          className="mt-4 inline-block rounded-lg border-2 border-blue-500 px-4 py-3 font-bold text-blue-200 hover:bg-blue-950/40"
        >
          Sign in to rank issues and log voter outreach
        </Link>
      )}

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.35fr_.65fr]">
        <div className="max-h-[520px] overflow-y-auto pr-1">
          {loading ? (
            <p className="text-sm text-slate-400">Loading voter concerns...</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {issues.map((issue) => {
                const rank = priorities[issue.id]
                return (
                  <article
                    id={`issue-${issue.id}`}
                    key={issue.id}
                    className={`rounded-lg border p-4 ${selectedIssue === issue.id ? 'border-amber-400 bg-amber-950/20' : 'border-slate-600 bg-slate-900/50'}`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedIssue(issue.id === selectedIssue ? null : issue.id)}
                      className="w-full text-left"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                            {issue.level === 'local' ? `${issue.county || 'Local'} County` : issue.level === 'state' ? 'Georgia statewide' : 'National'}
                          </p>
                          <h3 className="mt-1 font-black text-white">
                            {issue.level === 'local' && <span className="mr-2" title="Public red flag voter issue">🚩</span>}
                            {issue.concern_topic}
                          </h3>
                        </div>
                        {rank && (
                          <span className="rounded-full bg-amber-400 px-2 py-1 text-xs font-black text-slate-950">
                            #{rank}
                          </span>
                        )}
                      </div>
                      {issue.description && <p className="mt-2 text-xs leading-relaxed text-slate-300">{issue.description}</p>}
                      {issue.citation_title && issue.citation_url && (
                        <a
                          href={issue.citation_url}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-2 block text-xs font-bold text-cyan-300 underline underline-offset-2"
                          onClick={(event) => event.stopPropagation()}
                        >
                          Source: {issue.citation_title}
                        </a>
                      )}
                      <div className="mt-3 flex flex-wrap gap-2 text-xs">
                        <span className="rounded bg-slate-800 px-2 py-1 text-slate-200">
                          Community reports: {issue.community_reports || 0}
                        </span>
                        <span className="rounded bg-slate-800 px-2 py-1 text-slate-200">
                          County outreach: {issue.county_outreach || 0}
                        </span>
                        <span className="rounded bg-slate-800 px-2 py-1 text-slate-200">
                          Feedback: {issue.county_feedback || 0}
                        </span>
                      </div>
                    </button>

                    {selectedIssue === issue.id && (
                      <div className="mt-4 space-y-3 border-t border-slate-700 pt-4">
                        {issue.what_they_say && (
                          <p className="rounded bg-slate-950/50 p-3 text-xs italic text-slate-300">
                            “{issue.what_they_say}”
                          </p>
                        )}
                        {issue.resolution_suggestion && (
                          <p className="text-xs text-slate-300">
                            <strong className="text-amber-300">Suggested voter message:</strong>{' '}
                            Talk with voters about {issue.concern_topic.toLowerCase()}. {issue.resolution_suggestion}
                          </p>
                        )}

                        <div className="rounded-lg border border-cyan-500/40 bg-slate-950/60 p-3">
                          <p className="text-xs font-black uppercase tracking-wide text-cyan-200">
                            Weekly policy perspectives
                          </p>
                          <div className="mt-3 grid gap-3 sm:grid-cols-2">
                            <div className="rounded border border-blue-500/30 bg-blue-950/20 p-3">
                              <p className="text-xs font-black text-blue-200">Left-leaning approach</p>
                              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                                {issue.left_perspective}
                              </p>
                            </div>
                            <div className="rounded border border-red-500/30 bg-red-950/20 p-3">
                              <p className="text-xs font-black text-red-200">Center-right approach</p>
                              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                                {issue.center_right_perspective}
                              </p>
                            </div>
                          </div>
                          <p className="mt-3 text-[11px] leading-relaxed text-amber-200">
                            Disclaimer: {issue.perspective_disclaimer}
                          </p>
                          <p className="mt-1 text-[11px] text-slate-400">
                            Source check: {issue.source_checked_at
                              ? `${issue.source_status}; ${new Date(issue.source_checked_at).toLocaleDateString()}`
                              : 'official source scheduled for the next weekly check'}
                          </p>
                        </div>

                        {activeUserId ? (
                          <>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => rankIssue(issue.id, -1)}
                                className="rounded border border-slate-500 px-3 py-2 text-xs font-bold text-slate-200"
                              >
                                Raise priority
                              </button>
                              <button
                                type="button"
                                onClick={() => rankIssue(issue.id, 1)}
                                className="rounded border border-slate-500 px-3 py-2 text-xs font-bold text-slate-200"
                              >
                                Lower priority
                              </button>
                            </div>
                            <input
                              value={contactName}
                              onChange={(event) => setContactName(event.target.value)}
                              placeholder="Contact name (optional)"
                              className="w-full rounded border border-slate-600 bg-slate-950 px-3 py-2 text-sm text-white"
                            />
                            <textarea
                              value={feedback}
                              onChange={(event) => setFeedback(event.target.value)}
                              placeholder="What did the voter say?"
                              className="min-h-20 w-full rounded border border-slate-600 bg-slate-950 px-3 py-2 text-sm text-white"
                            />
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => logFeedback(issue.id)}
                                className="rounded bg-amber-500 px-3 py-2 text-xs font-black text-slate-950"
                              >
                                Save voter note +5
                              </button>
                              <button
                                type="button"
                                onClick={() => logOutreach(issue.id)}
                                className="rounded bg-green-600 px-3 py-2 text-xs font-black text-white"
                              >
                                Log voter contact +10
                              </button>
                            </div>
                          </>
                        ) : (
                          <Link
                            href={`/auth/login?returnTo=${encodeURIComponent(`/dashboard/${encodeURIComponent(county)}`)}`}
                            className="inline-block rounded border border-blue-500 px-3 py-2 text-xs font-bold text-blue-200"
                          >
                            Sign in to rank, contact, and capture feedback
                          </Link>
                        )}
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          )}
        </div>

        <aside className="rounded-lg border border-slate-600 bg-slate-950/40 p-4">
          <h3 className="font-black text-white">Add an issue</h3>
          <p className="mt-1 text-xs text-slate-400">
            Add a concern raised by a voter. It is saved to {county} County and marked as community feedback.
          </p>
          {activeUserId ? (
            <div className="mt-4 space-y-3">
              <input
                value={newIssue}
                onChange={(event) => setNewIssue(event.target.value)}
                placeholder="Issue title"
                className="w-full rounded border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white"
              />
              <textarea
                value={newIssueDetails}
                onChange={(event) => setNewIssueDetails(event.target.value)}
                placeholder="What are voters saying?"
                className="min-h-24 w-full rounded border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white"
              />
              <label className="block text-xs font-bold text-slate-300">
                Next contact date
                <input
                  type="date"
                  value={nextContactDate}
                  onChange={(event) => setNextContactDate(event.target.value)}
                  className="mt-2 w-full rounded border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="flex items-start gap-3 rounded border border-green-500/30 bg-green-950/20 p-3 text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={contactMade}
                  onChange={(event) => setContactMade(event.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  Contact already completed
                  <span className="mt-1 block text-green-300">Adds 15 contact points and records a second report.</span>
                </span>
              </label>
              <button
                type="button"
                onClick={addIssue}
                className="w-full rounded bg-red-600 px-4 py-3 text-sm font-black text-white"
              >
                Add issue to county
              </button>
            </div>
          ) : (
            <Link
              href={`/auth/login?returnTo=${encodeURIComponent(`/dashboard/${encodeURIComponent(county)}`)}`}
              className="mt-4 inline-block rounded border border-blue-500 px-3 py-2 text-xs font-bold text-blue-200"
            >
              Sign in to add issues
            </Link>
          )}
          {message && <p className="mt-3 text-xs text-slate-300">{message}</p>}
        </aside>
      </div>
    </section>
  )
}
