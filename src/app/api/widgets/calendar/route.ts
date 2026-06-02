import { NextResponse } from 'next/server'
import { getCached, setCache, isConnected } from '@/lib/db'
import type { CalendarEvent } from '@/lib/integrations/base'

export async function GET() {
  if (!isConnected('google')) {
    return NextResponse.json({ events: [], connected: false })
  }

  // Check cache (5 minutes TTL)
  const cacheKey = 'widget:calendar'
  const cached = getCached<CalendarEvent[]>(cacheKey)
  if (cached) {
    return NextResponse.json({ events: cached, connected: true, cached: true })
  }

  try {
    const { googleIntegration } = await import('@/lib/integrations/google')
    const events = await googleIntegration.fetchCalendarEvents!()
    setCache(cacheKey, events, 5 * 60)
    return NextResponse.json({ events, connected: true })
  } catch (err) {
    console.error('Calendar widget error:', err)
    const message = err instanceof Error ? err.message : 'Failed to fetch calendar'
    return NextResponse.json({ error: message, events: [], connected: true }, { status: 500 })
  }
}
