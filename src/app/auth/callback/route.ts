import { createClient } from '@/lib/supabase/server'
import { createClient as createServiceClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { ensureUserProfile } from '@/lib/supabase/profile-service'

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const code = searchParams.get('code')
  const error = searchParams.get('error')
  const errorDescription = searchParams.get('error_description')
  const requestedReturnTo = searchParams.get('returnTo')
  const returnTo = requestedReturnTo?.startsWith('/') ? requestedReturnTo : '/dashboard'

  // Handle OAuth errors
  if (error) {
    const redirectUrl = new URL('/auth/login', request.url)
    redirectUrl.searchParams.set('error', error)
    if (errorDescription) {
      redirectUrl.searchParams.set('error_description', errorDescription)
    }
    return NextResponse.redirect(redirectUrl)
  }

  if (code) {
    try {
      const supabase = await createClient()
      if (!supabase) {
        throw new Error('Failed to initialize Supabase client')
      }
      
      const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code)
      
      if (exchangeError) {
        console.error('Exchange code error:', exchangeError)
        const redirectUrl = new URL('/auth/login', request.url)
        redirectUrl.searchParams.set('error', 'auth_error')
        redirectUrl.searchParams.set('error_description', exchangeError.message)
        return NextResponse.redirect(redirectUrl)
      }

      if (data.user) {
        const serviceUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
        const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
        if (!serviceUrl || !serviceKey) {
          throw new Error('Missing Supabase admin credentials')
        }
        const admin = createServiceClient(serviceUrl, serviceKey, {
          auth: { autoRefreshToken: false, persistSession: false },
        })
        await ensureUserProfile(admin, data.user)
      }
      
      return NextResponse.redirect(new URL(returnTo, request.url))
    } catch (err) {
      console.error('Callback error:', err)
      const redirectUrl = new URL('/auth/login', request.url)
      redirectUrl.searchParams.set('error', 'callback_error')
      return NextResponse.redirect(redirectUrl)
    }
  }

  return NextResponse.redirect(new URL('/auth/login', request.url))
}

