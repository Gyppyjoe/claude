import { NextResponse } from 'next/server'
import { getCached, setCache, isConnected } from '@/lib/db'
import type { Email } from '@/lib/integrations/base'

export async function GET() {
  if (!isConnected('google')) {
    return NextResponse.json({ emails: [], connected: false })
  }

  // Check cache (2 minutes TTL)
  const cacheKey = 'widget:email'
  const cached = getCached<Email[]>(cacheKey)
  if (cached) {
    return NextResponse.json({ emails: cached, connected: true, cached: true })
  }

  try {
    const { googleIntegration } = await import('@/lib/integrations/google')
    const emails = await googleIntegration.fetchEmails!()
    setCache(cacheKey, emails, 2 * 60)
    return NextResponse.json({ emails, connected: true })
  } catch (err) {
    console.error('Email widget error:', err)
    const message = err instanceof Error ? err.message : 'Failed to fetch emails'
    return NextResponse.json({ error: message, emails: [], connected: true }, { status: 500 })
  }
}
