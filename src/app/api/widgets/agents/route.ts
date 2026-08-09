import { NextResponse } from 'next/server'
import { getCached, setCache, isConnected } from '@/lib/db'
import type { AgentOutput } from '@/lib/integrations/base'

export async function GET() {
  if (!isConnected('marblism')) {
    return NextResponse.json({ outputs: [], connected: false })
  }

  const cacheKey = 'widget:agents'
  const cached = getCached<AgentOutput[]>(cacheKey)
  if (cached) {
    return NextResponse.json({ outputs: cached, connected: true, cached: true })
  }

  try {
    const { marblismIntegration } = await import('@/lib/integrations/marblism')
    const outputs = await marblismIntegration.fetchAgentOutputs!()
    setCache(cacheKey, outputs, 5 * 60)
    return NextResponse.json({ outputs, connected: true })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to fetch agent outputs'
    return NextResponse.json({ error: message, outputs: [], connected: true }, { status: 500 })
  }
}
