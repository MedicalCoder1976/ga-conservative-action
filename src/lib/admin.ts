import { createClient } from '@/lib/supabase/server'

export function isAdminEmail(email?: string | null) {
  if (!email) return false
  const configured = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean)

  return configured.includes(email.toLowerCase())
}

export async function getAdminUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user && isAdminEmail(user.email) ? user : null
}
