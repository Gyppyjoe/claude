import { NextRequest, NextResponse } from 'next/server'
import { getIntegration } from '@/lib/integrations/registry'
import { saveIntegrationTokens } from '@/lib/db'
import { cookies } from 'next/headers'

export async function GET(
  req: NextRequest,
  { params }: { params: { service: string } }
) {
  const { service } = params
  const integration = getIntegration(service)

  if (!integration) {
    return NextResponse.json({ error: 'Integration not found' }, { status: 404 })
  }

  const searchParams = req.nextUrl.searchParams
  const code = searchParams.get('code')
  const state = searchParams.get('state')
  const error = searchParams.get('error')

  if (error) {
    return NextResponse.redirect(
      new URL(`/?error=${encodeURIComponent(error)}`, req.url)
    )
  }

  if (!code) {
    return NextResponse.json({ error: 'No code provided' }, { status: 400 })
  }

  // Verify state
  const cookieStore = cookies()
  const savedState = cookieStore.get(`oauth_state_${service}`)?.value

  if (!savedState || savedState !== state) {
    return NextResponse.json({ error: 'Invalid state parameter' }, { status: 400 })
  }

  // Clear state cookie
  cookieStore.delete(`oauth_state_${service}`)

  try {
    const tokens = await integration.handleCallback(code)
    saveIntegrationTokens(service, tokens)

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
    return NextResponse.redirect(
      new URL(`/?connected=${service}`, appUrl)
    )
  } catch (err) {
    console.error(`OAuth callback error for ${service}:`, err)
    const message = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.redirect(
      new URL(`/?error=${encodeURIComponent(message)}`, req.url)
    )
  }
}
