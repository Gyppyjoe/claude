import { NextResponse } from 'next/server'
import { isConnected, getHealthMetrics } from '@/lib/db'

export async function GET() {
  if (!isConnected('garmin')) {
    return NextResponse.json({ metrics: [], connected: false })
  }

  try {
    const metrics = getHealthMetrics(7)
    return NextResponse.json({ metrics, connected: true })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to fetch health metrics'
    return NextResponse.json({ error: message, metrics: [], connected: true }, { status: 500 })
  }
}
