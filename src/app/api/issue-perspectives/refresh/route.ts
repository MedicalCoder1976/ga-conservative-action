import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { voterIssueCitations } from '@/lib/voter-issue-citations'

export const maxDuration = 60

export async function GET(request: NextRequest) {
  const expected = process.env.CRON_SECRET
  const supplied = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!expected || supplied !== expected) {
    return NextResponse.json({ error: 'Unauthorized cron request' }, { status: 401 })
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) {
    return NextResponse.json({ error: 'Missing Supabase credentials' }, { status: 500 })
  }

  const supabase = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const concerns = await supabase
    .from('voter_concerns')
    .select('id,concern_topic,source_type')
    .eq('source_type', 'admin_entry')

  if (concerns.error) {
    return NextResponse.json({ error: concerns.error.message }, { status: 500 })
  }

  const results = await Promise.all((concerns.data || []).map(async (concern) => {
    const citation = voterIssueCitations[concern.concern_topic]
    if (!citation) return { concern: concern.concern_topic, status: 'missing_citation' }

    let sourceStatus = 'available'
    try {
      const response = await fetch(citation.url, {
        method: 'GET',
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
        headers: { 'User-Agent': 'GA-Issues-Source-Checker/1.0' },
      })
      if (!response.ok) sourceStatus = `http_${response.status}`
    } catch {
      sourceStatus = 'unavailable'
    }

    const result = sourceStatus === 'available'
      ? await supabase.from('voter_concerns').update({
        related_activity_type: `source-checked:${new Date().toISOString()}`,
      }).eq('id', concern.id)
      : { error: null }

    return {
      concern: concern.concern_topic,
      status: result.error ? 'database_error' : sourceStatus,
    }
  }))

  const failures = results.filter((result) => result.status === 'database_error')
  if (failures.length > 0) {
    return NextResponse.json({ refreshed: results.length - failures.length, failures }, { status: 500 })
  }

  return NextResponse.json({ refreshed: results.length, checked_at: new Date().toISOString() })
}
