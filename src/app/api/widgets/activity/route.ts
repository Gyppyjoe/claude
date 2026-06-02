import { NextResponse } from 'next/server'
import { getCached, setCache, isConnected } from '@/lib/db'
import type { Activity } from '@/lib/integrations/base'

export async function GET() {
  if (!isConnected('strava')) {
    return NextResponse.json({ activities: [], connected: false })
  }

  // Check cache (30 minutes TTL)
  const cacheKey = 'widget:activity'
  const cached = getCached<Activity[]>(cacheKey)
  if (cached) {
    return NextResponse.json({ activities: cached, connected: true, cached: true })
  }

  try {
    const { stravaIntegration } = await import('@/lib/integrations/strava')
    const activities = await stravaIntegration.fetchActivity!()
    setCache(cacheKey, activities, 30 * 60)
    return NextResponse.json({ activities, connected: true })
  } catch (err) {
    console.error('Activity widget error:', err)
    const message = err instanceof Error ? err.message : 'Failed to fetch activities'
    return NextResponse.json({ error: message, activities: [], connected: true }, { status: 500 })
  }
}
