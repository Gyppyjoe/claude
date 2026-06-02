import { NextRequest, NextResponse } from 'next/server'

function getPlaidBaseUrl(): string {
  return process.env.PLAID_ENV === 'sandbox'
    ? 'https://sandbox.plaid.com'
    : 'https://production.plaid.com'
}

// GET: Create a Plaid Link token
export async function GET(req: NextRequest) {
  const state = req.nextUrl.searchParams.get('state') || ''

  try {
    const baseUrl = getPlaidBaseUrl()
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'

    const res = await fetch(`${baseUrl}/link/token/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: process.env.PLAID_CLIENT_ID,
        secret: process.env.PLAID_SECRET,
        client_name: 'Life OS',
        language: 'en',
        country_codes: ['US'],
        user: { client_user_id: 'life-os-user' },
        products: ['transactions'],
        redirect_uri: `${appUrl}/api/integrations/callback/plaid`,
      }),
    })

    const data = await res.json()

    if (data.error_code) {
      return NextResponse.json(
        { error: data.error_message || data.error_code },
        { status: 400 }
      )
    }

    return NextResponse.json({ link_token: data.link_token, state })
  } catch (err) {
    console.error('Plaid link token error:', err)
    return NextResponse.json(
      { error: 'Failed to create Plaid link token' },
      { status: 500 }
    )
  }
}

// POST: Exchange public token for access token
export async function POST(req: NextRequest) {
  try {
    const { public_token } = await req.json()

    if (!public_token) {
      return NextResponse.json({ error: 'No public_token provided' }, { status: 400 })
    }

    const { plaidIntegration } = await import('@/lib/integrations/plaid')
    const { saveIntegrationTokens } = await import('@/lib/db')

    const tokens = await plaidIntegration.handleCallback(public_token)
    saveIntegrationTokens('plaid', tokens)

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Plaid exchange error:', err)
    const message = err instanceof Error ? err.message : 'Exchange failed'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
