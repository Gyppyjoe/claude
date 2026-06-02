import { NextResponse } from 'next/server'
import { getCached, setCache, isConnected } from '@/lib/db'
import type { Task } from '@/lib/integrations/base'

export async function GET() {
  if (!isConnected('todoist')) {
    return NextResponse.json({ tasks: [], connected: false })
  }

  // Check cache (2 minutes TTL)
  const cacheKey = 'widget:tasks'
  const cached = getCached<Task[]>(cacheKey)
  if (cached) {
    return NextResponse.json({ tasks: cached, connected: true, cached: true })
  }

  try {
    const { todoistIntegration } = await import('@/lib/integrations/todoist')
    const tasks = await todoistIntegration.fetchTasks!()
    setCache(cacheKey, tasks, 2 * 60)
    return NextResponse.json({ tasks, connected: true })
  } catch (err) {
    console.error('Tasks widget error:', err)
    const message = err instanceof Error ? err.message : 'Failed to fetch tasks'
    return NextResponse.json({ error: message, tasks: [], connected: true }, { status: 500 })
  }
}
