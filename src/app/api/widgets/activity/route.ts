import { NextResponse } from 'next/server'
import { getCached, setCache, isConnected } from '@/lib/db'
import type { Activity } from '@/lib/integrations/base'

export async function GET() {
  const stravaOn = isConnected('strava')
  const garminOn = isConnected('garmin')

  if (!stravaOn && !garminOn) {
    return NextResponse.json({ activities: [], connected: false })
  }

  const cacheKey = 'widget:activity'
  const cached = getCached<Activity[]>(cacheKey)
  if (cached) {
    return NextResponse.json({ activities: cached, connected: true, cached: true })
  }

  try {
    let activities: Activity[] = []

    if (stravaOn) {
      const { stravaIntegration } = await import('@/lib/integrations/strava')
      activities = await stravaIntegration.fetchActivity!()
    } else if (garminOn) {
      const { garminIntegration } = await import('@/lib/integrations/garmin')
      activities = await garminIntegration.fetchActivity!()
    }

    const ttl = stravaOn ? 30 * 60 : 5 * 60  // Garmin data is local so shorter cache
    setCache(cacheKey, activities, ttl)
    return NextResponse.json({ activities, connected: true })
  } catch (err) {
    console.error('Activity widget error:', err)
    const message = err instanceof Error ? err.message : 'Failed to fetch activities'
    return NextResponse.json({ error: message, activities: [], connected: true }, { status: 500 })
  }
}
