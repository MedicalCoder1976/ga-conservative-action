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
  center_right_perspective?: string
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
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState<string | null>(null)
  const [quickNote, setQuickNote] = useState('')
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

  const logContactQuick = async (concernId: string) => {
    if (!activeUserId) return
    try {
      await submitAction({
        action: 'outreach',
        concern_id: concernId,
        activity_type: 'Voter conversation',
        contact_name: '',
        feedback: '',
      })
      setStatus('🤝 Voter contact logged! +10 pts')
      await loadIssues()
      await onProgress?.()
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Unable to log contact')
    }
  }

  const openNoteEditor = (concernId: string) => {
    setSelectedIssue(concernId)
    window.requestAnimationFrame(() => {
      document.getElementById(`feedback-${concernId}`)?.focus()
    })
  }

  const quickContact = async (concernId: string) => {
    if (!activeUserId) return
    try {
      await submitAction({
        action: 'outreach',
        concern_id: concernId,
        activity_type: 'Voter conversation',
        contact_name: '',
        feedback: quickNote.trim(),
      })
      setQuickNote('')
      setStatus(`🤝 Voter contact logged! +10 pts`)
      await loadIssues()
      await onProgress?.()
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Unable to log contact')
    }
  }

  const quickSaveNote = async (concernId: string) => {
    if (!activeUserId) return
    if (quickNote.trim().length < 3) {
      setStatus('Add a few words about what the voter said first')
      return
    }
    try {
      await submitAction({ action: 'feedback', concern_id: concernId, feedback: quickNote.trim() })
      setQuickNote('')
      setStatus('📝 Voter note saved! +5 pts')
      await loadIssues()
      await onProgress?.()
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Unable to save note')
    }
  }

  const shareToSocial = async (platform: 'twitter' | 'facebook' | 'copy', topic: string, solution: string) => {
    const shareText = `💡 ${topic}: ${solution} #Georgia #ConservativeValues #FreeMarket`
    if (platform === 'twitter') {
      window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener,noreferrer')
    } else if (platform === 'facebook') {
      window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.href)}&quote=${encodeURIComponent(shareText)}`, '_blank', 'noopener,noreferrer')
    } else {
      await navigator.clipboard.writeText(shareText)
    }
    await logEngagementMetric('share')
  }

  const rankedCount = Object.keys(priorities).length
  const localIssues = issues.filter((i) => i.level === 'local' && i.source_type === 'community_feedback')
  const stateIssues = issues.filter((i) => i.level !== 'local')
  // Featured issue only from user-reported local issues — never default to statewide/national
  const featuredIssue = localIssues.find((i) => i.id === selectedIssue)
    || localIssues.find((i) => priorities[i.id])
    || localIssues[0]
    || null
  const outreachCount = localIssues.reduce((total, issue) => total + (issue.my_county_outreach || 0), 0)
  const feedbackCount = localIssues.reduce((total, issue) => total + (issue.my_county_feedback || 0), 0)
  const missionSteps = [
    { label: 'Choose a voter issue', complete: rankedCount > 0 },
    { label: 'Talk with 3 voters', complete: outreachCount >= 3, progress: `${Math.min(outreachCount, 3)}/3` },
    { label: 'Capture 2 voter notes', complete: feedbackCount >= 2, progress: `${Math.min(feedbackCount, 2)}/2` },
  ]
  const completedSteps = missionSteps.filter((step) => step.complete).length
  const missionPercent = Math.round((completedSteps / missionSteps.length) * 100)

  const startMission = async () => {
    if (!featuredIssue) {
      // No local issue yet — scroll to the add-issue form
      document.getElementById('add-issue-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      setStatus('Write down what voters are talking about to start your campaign 👇')
      return
    }
    setSelectedIssue(featuredIssue.id)
    if (!priorities[featuredIssue.id]) {
      await rankIssue(featuredIssue.id, 0)
    }
    document.getElementById('quick-action-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  return (
    <section id="county-mission" className="mb-8 overflow-hidden rounded-xl border-2 border-amber-500/50 bg-gradient-to-br from-slate-900 via-amber-950/10 to-slate-900 shadow-2xl shadow-amber-900/20">
      {/* Section header */}
      <div className="bg-gradient-to-r from-amber-600/20 via-orange-600/10 to-amber-600/20 border-b border-amber-500/30 px-6 py-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="text-3xl">🏛️</span>
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.22em] text-amber-400">County campaign</p>
              <h2 className="text-2xl font-black text-white">Talk to voters. Earn points.</h2>
              <p className="mt-0.5 text-xs text-slate-300">Every voter conversation earns +10 pts · the more you talk, the higher you climb</p>
            </div>
          </div>
          <span className={`self-start rounded-full border px-4 py-1.5 text-xs font-black sm:self-auto ${completedSteps === missionSteps.length ? 'border-green-400 bg-green-500/20 text-green-200' : missionPercent > 0 ? 'border-amber-400/50 bg-amber-500/20 text-amber-200' : 'border-slate-500 bg-slate-800 text-slate-300'}`}>
            {completedSteps === missionSteps.length ? '🎉 Mission complete!' : `${missionPercent}% complete`}
          </span>
        </div>
      </div>

      <div className="p-6">

      {status && (
        <div className="mt-0 mb-4 flex items-center gap-3 rounded-xl border border-green-500/40 bg-gradient-to-r from-green-950/50 to-emerald-950/50 px-4 py-3 shadow-lg shadow-green-900/20">
          <span className="text-xl">✅</span>
          <p className="text-sm font-black text-green-100">{status}</p>
        </div>
      )}

      {activeUserId && (
        <div className="rounded-xl border border-amber-400/30 bg-gradient-to-br from-slate-900/80 to-amber-950/10 p-4 shadow-inner">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-400">Your score</p>
              <p className="mt-1 text-lg font-black text-white">
                Talk to voters in {county} County. <span className="text-amber-300">+10 pts per conversation.</span>
              </p>
              <p className="mt-1 text-xs text-slate-400">
                <span className="font-bold text-amber-300">{getEngagementRank(engagement.points).name}</span>
                {' · '}{engagement.points} pts
                {engagement.countyRank ? ` · #${engagement.countyRank} in ${county}` : ''}
                {engagement.stateRank ? ` · #${engagement.stateRank} in Georgia` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={startMission}
              className="shrink-0 rounded-xl bg-gradient-to-r from-amber-500 to-orange-400 px-6 py-3 text-sm font-black text-slate-950 shadow-lg shadow-amber-900/40 transition hover:from-amber-400 hover:to-orange-300"
            >
              {completedSteps === missionSteps.length
                ? '🎉 Mission complete — review'
                : !missionSteps[0].complete
                  ? '🚀 Start mission → choose an issue'
                  : !missionSteps[1].complete
                    ? '🗣️ Next: talk to a voter'
                    : '📝 Next: capture a note'}
            </button>
          </div>
          <div className="mt-4 h-4 overflow-hidden rounded-full border border-slate-700 bg-slate-900 shadow-inner" aria-label={`Mission ${missionPercent}% complete`}>
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500 via-orange-400 to-amber-300 shadow-sm shadow-amber-500/50 transition-all duration-700"
              style={{ width: `${missionPercent}%` }}
            />
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {missionSteps.map((step, index) => {
              const incompleteStyles = ['border-red-500/40 bg-red-950/20', 'border-amber-500/40 bg-amber-950/20', 'border-green-500/30 bg-green-950/10']
              const circleStyles = ['bg-red-700', 'bg-amber-600', 'bg-green-700']
              return (
                <div key={step.label} className={`rounded-xl border p-3 transition ${step.complete ? 'border-green-500/60 bg-green-950/30' : incompleteStyles[index]}`}>
                  <div className="flex items-center gap-2">
                    <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-black text-white ${step.complete ? 'bg-green-500' : circleStyles[index]}`}>
                      {step.complete ? '✓' : index + 1}
                    </span>
                    <p className="text-xs font-black text-slate-100">{step.label}</p>
                    {step.progress && <span className="ml-auto text-xs font-black text-amber-300">{step.progress}</span>}
                  </div>
                </div>
              )
            })}
          </div>

          {/* Inline quick-action card */}
          {activeUserId && missionSteps[0].complete && completedSteps < missionSteps.length && featuredIssue && (
            <div id="quick-action-card" className="mt-4 rounded-xl border-2 border-green-500/40 bg-gradient-to-br from-green-950/30 via-slate-900 to-slate-900 p-4 shadow-lg shadow-green-900/20">
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-green-400">
                    {!missionSteps[1].complete ? '🗣️ Talk to a voter about this' : '📝 Capture what a voter said'}
                  </p>
                  <p className="mt-1 font-black text-white">{featuredIssue.concern_topic}</p>
                  {featuredIssue.description && (
                    <p className="mt-0.5 line-clamp-2 text-xs text-slate-400">{featuredIssue.description}</p>
                  )}
                </div>
                <span className="shrink-0 rounded-lg border border-green-500/40 bg-green-950/40 px-2 py-1 text-xs font-black text-green-200">
                  {outreachCount}/3 contacts
                </span>
              </div>
              <textarea
                value={quickNote}
                onChange={(event) => setQuickNote(event.target.value)}
                placeholder="What did the voter say? (optional — add a note to earn +5 more)"
                className="min-h-16 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-green-500/60 focus:outline-none"
              />
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => quickContact(featuredIssue.id)}
                  className="flex-1 rounded-xl bg-gradient-to-r from-green-600 to-emerald-500 px-4 py-3 font-black text-white shadow-md shadow-green-900/40 transition hover:from-green-500 hover:to-emerald-400"
                >
                  🤝 Log voter contact +10
                </button>
                {quickNote.trim().length >= 3 && (
                  <button
                    type="button"
                    onClick={() => quickSaveNote(featuredIssue.id)}
                    className="rounded-xl bg-gradient-to-r from-amber-500 to-orange-400 px-4 py-3 font-black text-slate-950 shadow-md shadow-amber-900/40 transition hover:from-amber-400 hover:to-orange-300"
                  >
                    📝 +5
                  </button>
                )}
              </div>
              <p className="mt-2 text-center text-[10px] text-slate-500">
                No name or detail required · tap once to log a contact
              </p>
            </div>
          )}
        </div>
      )}

      {activeUserId && (
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => logEngagementMetric('education')} className="rounded-lg border-2 border-cyan-500/50 bg-cyan-950/30 px-4 py-2 text-xs font-black text-cyan-100 transition hover:border-cyan-400 hover:bg-cyan-900/40">
            📚 Study the issue +15
          </button>
          <button type="button" onClick={() => logEngagementMetric('share')} className="rounded-lg border-2 border-green-500/50 bg-green-950/30 px-4 py-2 text-xs font-black text-green-100 transition hover:border-green-400 hover:bg-green-900/40">
            🔗 Share an issue +5
          </button>
          <button type="button" onClick={() => logEngagementMetric('referral')} className="rounded-lg border-2 border-purple-500/50 bg-purple-950/30 px-4 py-2 text-xs font-black text-purple-100 transition hover:border-purple-400 hover:bg-purple-900/40">
            👥 Refer a voter +25
          </button>
        </div>
      )}

      {!activeUserId && (
        <Link
          href={`/auth/login?returnTo=${encodeURIComponent(`/dashboard/${encodeURIComponent(county)}`)}`}
          className="mt-4 inline-block rounded-xl border-2 border-blue-500/60 bg-blue-950/30 px-5 py-3 font-bold text-blue-200 transition hover:bg-blue-900/40"
        >
          🔐 Sign in to log contacts and earn points
        </Link>
      )}

      {/* ── Part 1: Write your issue + your reported issues ── */}
      <div id="add-issue-form" className="mt-6 grid gap-5 lg:grid-cols-2">
        {/* Add issue form — always first so users write their own */}
        <div className="rounded-xl border-2 border-red-500/50 bg-gradient-to-br from-red-950/30 via-slate-900 to-slate-900 p-5 shadow-xl shadow-red-900/10">
          <div className="mb-4 flex items-center gap-2">
            <span className="text-2xl">🚩</span>
            <div>
              <h3 className="font-black text-white">What are voters talking about?</h3>
              <p className="text-xs text-slate-400">Write it down — it becomes your issue to track in {county} County</p>
            </div>
          </div>
          {activeUserId ? (
            <div className="space-y-3">
              <input
                value={newIssue}
                onChange={(event) => setNewIssue(event.target.value)}
                placeholder="e.g. Property taxes are too high"
                className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-red-500/60 focus:outline-none"
              />
              <textarea
                value={newIssueDetails}
                onChange={(event) => setNewIssueDetails(event.target.value)}
                placeholder="What exactly are they saying? (optional)"
                className="min-h-20 w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-red-500/60 focus:outline-none"
              />
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-green-500/40 bg-green-950/20 p-3 text-xs text-slate-200 hover:bg-green-950/30">
                <input type="checkbox" checked={contactMade} onChange={(event) => setContactMade(event.target.checked)} className="mt-0.5 accent-green-500" />
                <span>
                  <span className="font-black text-green-200">Already spoke to a voter about this</span>
                  <span className="mt-1 block text-green-300/80">+25 pts total (issue + contact)</span>
                </span>
              </label>
              <button type="button" onClick={addIssue} className="w-full rounded-xl bg-gradient-to-r from-red-600 to-red-500 px-4 py-3 font-black text-white shadow-lg shadow-red-900/40 transition hover:from-red-500 hover:to-red-400">
                🚩 Report this issue +10 pts
              </button>
            </div>
          ) : (
            <Link href={`/auth/login?returnTo=${encodeURIComponent(`/dashboard/${encodeURIComponent(county)}`)}`} className="mt-4 block rounded-xl border border-blue-500/50 bg-blue-950/30 px-4 py-3 text-center font-bold text-blue-200 transition hover:bg-blue-900/30">
              🔐 Sign in to report an issue
            </Link>
          )}
        </div>

        {/* Your reported local issues */}
        <div>
          <p className="mb-3 text-[10px] font-black uppercase tracking-widest text-red-400">Your reported issues in {county}</p>
          {loading ? (
            <p className="text-sm text-slate-400">Loading…</p>
          ) : localIssues.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-600 py-10 text-center">
              <span className="text-3xl">📋</span>
              <p className="text-sm font-black text-slate-300">No issues reported yet</p>
              <p className="text-xs text-slate-500">Write your first one using the form ←</p>
            </div>
          ) : (
            <div className="space-y-3">
              {localIssues.map((issue) => {
                const totalActivity = (issue.community_reports || 0) + (issue.county_outreach || 0) + (issue.county_feedback || 0)
                const noteOpen = selectedIssue === issue.id
                return (
                  <article key={issue.id} id={`issue-${issue.id}`} className="rounded-xl border-2 border-red-500/50 bg-slate-900/70 p-4">
                    <h3 className="font-black text-white">{issue.concern_topic}</h3>
                    {issue.description && <p className="mt-1 text-xs text-slate-300">{issue.description}</p>}
                    <p className="mt-2 text-[11px] text-slate-500">
                      {totalActivity > 0 ? `🔥 ${totalActivity} report${totalActivity === 1 ? '' : 's'}` : '🆕 No logs yet — tap below'}
                    </p>
                    {activeUserId ? (
                      <div className="mt-3 space-y-2">
                        <button type="button" onClick={() => logContactQuick(issue.id)} className="w-full rounded-xl bg-gradient-to-r from-green-600 to-emerald-500 px-4 py-3 font-black text-white shadow-md transition hover:from-green-500 hover:to-emerald-400">
                          🤝 Log voter contact +10
                        </button>
                        <button type="button" onClick={() => openNoteEditor(issue.id)} className="w-full rounded-lg border border-slate-600 px-3 py-2 text-xs font-bold text-slate-400 transition hover:border-amber-500/50 hover:text-amber-200">
                          {noteOpen ? '▲ Close note' : '📝 Add a note +5 (optional)'}
                        </button>
                        {noteOpen && (
                          <div className="space-y-2">
                            <textarea id={`feedback-${issue.id}`} value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="What did the voter say?" className="min-h-16 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-500/60 focus:outline-none" />
                            <button type="button" onClick={() => logFeedback(issue.id)} className="w-full rounded-lg bg-gradient-to-r from-amber-500 to-orange-400 px-3 py-2.5 font-black text-slate-950 transition hover:from-amber-400 hover:to-orange-300">
                              📝 Save voter note +5
                            </button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <Link href={`/auth/login?returnTo=${encodeURIComponent(`/dashboard/${encodeURIComponent(county)}`)}`} className="mt-3 block rounded-xl border border-blue-500/50 bg-blue-950/30 px-4 py-3 text-center text-sm font-bold text-blue-200 transition hover:bg-blue-900/30">
                        🔐 Sign in to log a contact
                      </Link>
                    )}
                  </article>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── Part 2: Conversation starters (statewide/national — read-only) ── */}
      {stateIssues.length > 0 && (
        <div className="mt-8">
          <div className="mb-3">
            <p className="text-[10px] font-black uppercase tracking-widest text-purple-400">💡 Looking for a conversation starter?</p>
            <h3 className="font-black text-white">Common issues we&apos;ve heard across Georgia</h3>
            <p className="text-xs text-slate-400">These are reference topics only — log your own conversations above for points</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {stateIssues.map((issue) => {
              const totalActivity = (issue.community_reports || 0) + (issue.county_outreach || 0) + (issue.county_feedback || 0)
              return (
                <div key={issue.id} className="rounded-xl border border-purple-500/30 bg-slate-900/50 p-4">
                  <p className="text-[10px] font-black uppercase tracking-widest text-purple-400">{issue.level === 'state' ? '🏛️ Georgia' : '🇺🇸 National'}</p>
                  <h4 className="mt-1 font-black leading-tight text-white">{issue.concern_topic}</h4>
                  {issue.description && <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{issue.description}</p>}
                  {issue.citation_title && issue.citation_url && (
                    <a href={issue.citation_url} target="_blank" rel="noreferrer" className="mt-2 block text-xs font-bold text-cyan-400 underline underline-offset-2 hover:text-cyan-300">
                      🔗 {issue.citation_title}
                    </a>
                  )}
                  {totalActivity > 0 && <p className="mt-2 text-[11px] text-slate-500">🔥 {totalActivity} state reports</p>}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* ── Part 3: Voter Reconnect — Market-Driven Solutions + Social Sharing ── */}
      {stateIssues.filter((i) => i.center_right_perspective).length > 0 && (
        <div className="mt-8 rounded-xl border-2 border-red-500/40 bg-gradient-to-br from-red-950/20 via-slate-900 to-slate-900 p-5 shadow-xl">
          <div className="mb-4">
            <p className="text-[10px] font-black uppercase tracking-widest text-red-400">🔴 Voter Reconnect</p>
            <h3 className="text-xl font-black text-white">Market-Driven Solutions</h3>
            <p className="mt-1 text-xs text-slate-400">Conservative, free-market answers to common concerns. Share them on social media and earn +5 pts each time.</p>
          </div>
          <div className="space-y-4">
            {stateIssues.filter((i) => i.center_right_perspective).map((issue) => (
              <div key={issue.id} className="rounded-xl border border-red-500/30 bg-slate-950/50 p-4">
                <h4 className="font-black text-red-200">{issue.concern_topic}</h4>
                <p className="mt-2 text-sm leading-relaxed text-slate-200">{issue.center_right_perspective}</p>
                {activeUserId ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" onClick={() => shareToSocial('twitter', issue.concern_topic, issue.center_right_perspective || '')} className="rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-xs font-black text-slate-200 transition hover:border-sky-500/50 hover:text-sky-300">
                      𝕏 Post +5
                    </button>
                    <button type="button" onClick={() => shareToSocial('facebook', issue.concern_topic, issue.center_right_perspective || '')} className="rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-xs font-black text-slate-200 transition hover:border-blue-500/50 hover:text-blue-300">
                      👍 Facebook +5
                    </button>
                    <button type="button" onClick={() => shareToSocial('copy', issue.concern_topic, issue.center_right_perspective || '')} className="rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-xs font-black text-slate-200 transition hover:border-amber-500/50 hover:text-amber-300">
                      📋 Copy +5
                    </button>
                  </div>
                ) : (
                  <Link href={`/auth/login?returnTo=${encodeURIComponent(`/dashboard/${encodeURIComponent(county)}`)}`} className="mt-3 inline-block rounded-lg border border-blue-500/40 px-3 py-2 text-xs font-bold text-blue-300 transition hover:bg-blue-950/30">
                    🔐 Sign in to share and earn +5
                  </Link>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
    </section>
  )
}
