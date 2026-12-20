import type { SupabaseClient, User } from '@supabase/supabase-js'

type ProfileClient = SupabaseClient

function profileUsername(user: User) {
  const metadata = user.user_metadata || {}
  const source =
    metadata.preferred_username ||
    metadata.username ||
    metadata.full_name ||
    metadata.name ||
    user.email?.split('@')[0] ||
    'voter'
  const sanitized = String(source)
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32)

  return `${sanitized || 'voter'}_${user.id.replace(/-/g, '').slice(0, 8)}`
}

export async function ensureUserProfile(
  supabase: ProfileClient,
  user: User,
) {
  const { error } = await supabase.from('profiles').upsert(
    {
      id: user.id,
      username: profileUsername(user),
      full_name:
        user.user_metadata?.full_name ||
        user.user_metadata?.name ||
        null,
      county: null,
      role: 'Visitor',
      show_real_name: false,
      points: 0,
    },
    { onConflict: 'id', ignoreDuplicates: true },
  )

  if (error) throw error
}
