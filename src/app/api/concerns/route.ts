import { createClient as createServerClient } from '@/lib/supabase/server'
import { createClient as createServiceClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { voterIssueCitations } from '@/lib/voter-issue-citations'

function getServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Missing Supabase credentials')
  return createServiceClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

export async function GET(request: NextRequest) {
  try {
    const county = request.nextUrl.searchParams.get('county')
    const supabase = getServiceClient()
    const auth = await createServerClient()
    const { data: { user } } = await auth.auth.getUser()
    const concernFields = 'id,concern_topic,description,what_they_say,mention_count,level,county,frequency,impact_score,is_trending,source_type' as const

    const [national, state, local] = await Promise.all([
      supabase.from('voter_concerns').select(concernFields).eq('level', 'national').in('source_type', ['community_feedback', 'admin_entry']).order('created_at', { ascending: false }),
      supabase.from('voter_concerns').select(concernFields).eq('level', 'state').in('source_type', ['community_feedback', 'admin_entry']).order('created_at', { ascending: false }),
      supabase.from('voter_concerns').select(concernFields).eq('level', 'local').in('source_type', ['community_feedback', 'admin_entry']).order('created_at', { ascending: false }),
    ])

    if (national.error || state.error || local.error) {
      throw national.error || state.error || local.error
    }

    let priorities: Array<{ concern_id: string; rank: number }> = []
    if (user && county) {
      const result = await supabase
        .from('voter_issue_priorities')
        .select('concern_id,rank')
        .eq('user_id', user.id)
        .eq('county', county)
        .order('rank', { ascending: true })
      if (!result.error) priorities = result.data || []
    }

    const [outreach, feedback] = await Promise.all([
      county
        ? supabase.from('voter_issue_outreach').select('concern_id').eq('county', county)
        : Promise.resolve({ data: [], error: null }),
      county
        ? supabase.from('voter_issue_feedback').select('concern_id').eq('county', county)
        : Promise.resolve({ data: [], error: null }),
    ])
    const outreachTotals = new Map<string, number>()
    for (const row of outreach.data || []) {
      outreachTotals.set(row.concern_id, (outreachTotals.get(row.concern_id) || 0) + 1)
    }
    const feedbackTotals = new Map<string, number>()
    for (const row of feedback.data || []) {
      feedbackTotals.set(row.concern_id, (feedbackTotals.get(row.concern_id) || 0) + 1)
    }

    // Local issues are intentionally shared so every county sees the same statewide feed.
    const combine = [...(local.data || [])].filter((item) =>
      item.source_type !== 'admin_entry' || Boolean(voterIssueCitations[item.concern_topic])
    )
    const topics = new Set(combine.map((item) => item.concern_topic))
    for (const item of [...(state.data || []), ...(national.data || [])]) {
      if (
        !topics.has(item.concern_topic) &&
        (item.source_type !== 'admin_entry' || Boolean(voterIssueCitations[item.concern_topic]))
      ) {
        combine.push(item)
      }
    }

    return NextResponse.json({
      issues: combine.map((item) => ({
        ...item,
        citation_title: item.source_type === 'admin_entry' ? voterIssueCitations[item.concern_topic]?.title || null : null,
        citation_url: item.source_type === 'admin_entry' ? voterIssueCitations[item.concern_topic]?.url || null : null,
        community_reports: item.mention_count || 0,
        county_outreach: outreachTotals.get(item.id) || 0,
        county_feedback: feedbackTotals.get(item.id) || 0,
      })),
      priorities,
      user_id: user?.id || null,
    })
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch concerns' },
      { status: 500 },
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await createServerClient()
    const { data: { user } } = await auth.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Sign in required' }, { status: 401 })

    const body = await request.json()
    const county = typeof body.county === 'string' ? body.county.trim() : ''
    if (!county) return NextResponse.json({ error: 'County is required' }, { status: 400 })

    const supabase = getServiceClient()

    if (body.action === 'add_issue') {
      const topic = typeof body.topic === 'string' ? body.topic.trim() : ''
      const description = typeof body.description === 'string' ? body.description.trim() : ''
      if (topic.length < 3) return NextResponse.json({ error: 'Issue title is required' }, { status: 400 })

      const existing = await supabase
        .from('voter_concerns')
        .select('*')
        .eq('level', 'local')
        .eq('county', county)
        .ilike('concern_topic', topic)
        .limit(1)

      if (existing.error) throw existing.error
      if (existing.data && existing.data.length > 0) {
        const concern = existing.data[0]
        await supabase.from('voter_concerns').update({
          mention_count: (concern.mention_count || 0) + 1,
          updated_at: new Date().toISOString(),
          last_mention_date: new Date().toISOString().slice(0, 10),
        }).eq('id', concern.id)
        return NextResponse.json({ concern })
      }

      const inserted = await supabase.from('voter_concerns').insert({
        level: 'local',
        county,
        concern_topic: topic,
        description: description || `A voter-submitted issue raised in ${county} County.`,
        what_they_say: typeof body.what_they_say === 'string' ? body.what_they_say.trim() : '',
        frequency: 1,
        demographic_group: 'Voters',
        geographic_area: county,
        mention_count: 1,
        mentions_trend: 'trending_up',
        source_type: 'community_feedback',
        is_trending: true,
        impact_score: 1,
        last_mention_date: new Date().toISOString().slice(0, 10),
      }).select().single()

      if (inserted.error) throw inserted.error
      await supabase.rpc('increment_user_points', { user_id: user.id, points_to_add: 10 })
      await supabase.rpc('increment_county_score', { county_name: county, score_to_add: 10 })
      return NextResponse.json({ concern: inserted.data })
    }

    if (body.action === 'rank') {
      const concernId = typeof body.concern_id === 'string' ? body.concern_id : ''
      const rank = Number(body.rank)
      if (!concernId || !Number.isInteger(rank) || rank < 1) {
        return NextResponse.json({ error: 'Valid concern and rank are required' }, { status: 400 })
      }

      const existingPriority = await supabase
        .from('voter_issue_priorities')
        .select('rank')
        .eq('user_id', user.id)
        .eq('county', county)
        .eq('concern_id', concernId)
        .maybeSingle()
      if (existingPriority.error) throw existingPriority.error

      if (!existingPriority.data && rank > 1) {
        return NextResponse.json({ error: 'New priorities must start at rank 1' }, { status: 400 })
      }

      const isFirstRank = !existingPriority.data

      const result = await supabase
        .from('voter_issue_priorities')
        .upsert({
          user_id: user.id,
          county,
          concern_id: concernId,
          rank,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id,county,concern_id' })
        .select()
        .single()

      if (result.error) throw result.error
      if (isFirstRank) {
        await supabase.rpc('increment_user_points', { user_id: user.id, points_to_add: 5 })
        await supabase.rpc('increment_county_score', { county_name: county, score_to_add: 5 })
      }
      return NextResponse.json({ priority: result.data })
    }

    if (body.action === 'feedback') {
      const concernId = typeof body.concern_id === 'string' ? body.concern_id : ''
      const feedback = typeof body.feedback === 'string' ? body.feedback.trim() : ''
      if (!concernId || feedback.length < 3) {
        return NextResponse.json({ error: 'Issue and feedback are required' }, { status: 400 })
      }

      const inserted = await supabase.from('voter_issue_feedback').insert({
        user_id: user.id,
        county,
        concern_id: concernId,
        feedback,
        sentiment: typeof body.sentiment === 'string' ? body.sentiment : null,
      }).select().single()
      if (inserted.error) throw inserted.error

      await supabase.rpc('increment_user_points', { user_id: user.id, points_to_add: 5 })
      await supabase.rpc('increment_county_score', { county_name: county, score_to_add: 5 })
      return NextResponse.json({ feedback: inserted.data })
    }

    if (body.action === 'outreach') {
      const concernId = typeof body.concern_id === 'string' ? body.concern_id : ''
      if (!concernId) return NextResponse.json({ error: 'Issue is required' }, { status: 400 })

      const points = 10
      const inserted = await supabase.from('voter_issue_outreach').insert({
        user_id: user.id,
        county,
        concern_id: concernId,
        activity_type: typeof body.activity_type === 'string' ? body.activity_type : 'Voter conversation',
        contact_name: typeof body.contact_name === 'string' ? body.contact_name.trim() : null,
        feedback: typeof body.feedback === 'string' ? body.feedback.trim() : null,
        points,
      }).select().single()
      if (inserted.error) throw inserted.error

      const concern = await supabase
        .from('voter_concerns')
        .select('mention_count')
        .eq('id', concernId)
        .single()
      if (!concern.error) {
        await supabase.from('voter_concerns').update({
          mention_count: (concern.data?.mention_count || 0) + 1,
          updated_at: new Date().toISOString(),
          last_mention_date: new Date().toISOString().slice(0, 10),
        }).eq('id', concernId)
      }

      await supabase.rpc('increment_user_points', { user_id: user.id, points_to_add: points })
      await supabase.rpc('increment_county_score', { county_name: county, score_to_add: points })
      return NextResponse.json({ outreach: inserted.data })
    }

    if (body.action === 'education' || body.action === 'share' || body.action === 'referral') {
      const pointsByAction: Record<string, number> = {
        education: 15,
        share: 5,
        referral: 25,
      }
      const points = pointsByAction[body.action]
      const inserted = await supabase.from('engagement_events').insert({
        user_id: user.id,
        county,
        event_type: body.action,
        points,
        metadata: typeof body.metadata === 'object' && body.metadata ? body.metadata : {},
      }).select().single()
      if (inserted.error) throw inserted.error

      await supabase.rpc('increment_user_points', { user_id: user.id, points_to_add: points })
      await supabase.rpc('increment_county_score', { county_name: county, score_to_add: points })
      return NextResponse.json({ engagement: inserted.data })
    }

    return NextResponse.json({ error: 'Unsupported action' }, { status: 400 })
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update concerns' },
      { status: 500 },
    )
  }
}
