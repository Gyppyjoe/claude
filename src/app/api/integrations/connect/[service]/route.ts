import { NextRequest, NextResponse } from 'next/server'
import { getIntegration } from '@/lib/integrations/registry'
import { cookies } from 'next/headers'

export async function GET(
  _req: NextRequest,
  { params }: { params: { service: string } }
) {
  const { service } = params
  const integration = getIntegration(service)

  if (!integration) {
    return NextResponse.json({ error: 'Integration not found' }, { status: 404 })
  }

  // Generate random state for CSRF protection
  const state = Math.random().toString(36).substring(2) + Date.now().toString(36)

  // Store state in cookie
  const cookieStore = cookies()
  cookieStore.set(`oauth_state_${service}`, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 600, // 10 minutes
    path: '/',
  })

  const authUrl = integration.getAuthUrl(state)

  return NextResponse.redirect(authUrl)
}
