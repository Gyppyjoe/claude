import { NextRequest, NextResponse } from 'next/server'
import { saveIntegrationTokens, disconnectIntegration } from '@/lib/db'

// Handles API-key-based integrations (e.g. Marblism) where there's no OAuth redirect.
// POST { key: string } to connect, DELETE to disconnect.
export async function POST(
  req: NextRequest,
  { params }: { params: { service: string } }
) {
  const { service } = params
  const ALLOWED = ['marblism']
  if (!ALLOWED.includes(service)) {
    return NextResponse.json({ error: 'Unknown service' }, { status: 400 })
  }

  let key: string
  try {
    const body = await req.json()
    key = typeof body.key === 'string' ? body.key.trim() : ''
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  if (!key) {
    return NextResponse.json({ error: 'API key is required' }, { status: 400 })
  }

  saveIntegrationTokens(service, { access_token: key })
  return NextResponse.json({ ok: true })
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { service: string } }
) {
  disconnectIntegration(params.service)
  return NextResponse.json({ ok: true })
}
