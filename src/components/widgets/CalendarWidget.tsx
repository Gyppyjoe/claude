'use client'

import { useEffect, useState } from 'react'
import type { CalendarEvent } from '@/lib/integrations/base'

interface CalendarResponse {
  events: CalendarEvent[]
  connected: boolean
  error?: string
}

function formatTime(iso: string, allDay?: boolean): string {
  if (allDay) return 'All day'
  try {
    return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
  } catch {
    return iso
  }
}

function formatDay(iso: string): string {
  try {
    const date = new Date(iso)
    const today = new Date()
    const tomorrow = new Date(today)
    tomorrow.setDate(tomorrow.getDate() + 1)

    if (date.toDateString() === today.toDateString()) return 'Today'
    if (date.toDateString() === tomorrow.toDateString()) return 'Tomorrow'
    return date.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
  } catch {
    return iso
  }
}

function groupEventsByDay(events: CalendarEvent[]): Record<string, CalendarEvent[]> {
  const groups: Record<string, CalendarEvent[]> = {}
  for (const event of events) {
    const day = event.start.split('T')[0]
    if (!groups[day]) groups[day] = []
    groups[day].push(event)
  }
  return groups
}

function SkeletonLoader() {
  return (
    <div className="space-y-3 animate-pulse">
      {[1, 2, 3].map((i) => (
        <div key={i} className="space-y-2">
          <div className="h-4 bg-gray-800 rounded w-24" />
          <div className="h-14 bg-gray-800 rounded-lg" />
        </div>
      ))}
    </div>
  )
}

export default function CalendarWidget() {
  const [data, setData] = useState<CalendarResponse | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/widgets/calendar')
      .then((r) => r.json())
      .then(setData)
      .catch(() => setData({ events: [], connected: false, error: 'Network error' }))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="bg-gray-900 rounded-xl border border-gray-800 p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-gray-100 flex items-center gap-2">
          <span>📅</span>
          Upcoming Events
        </h2>
        {data?.connected && (
          <span className="text-xs text-gray-500">Next 7 days</span>
        )}
      </div>

      {loading && <SkeletonLoader />}

      {!loading && !data?.connected && (
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <div className="text-4xl mb-3">📧</div>
          <p className="text-gray-400 text-sm mb-4">Connect Google to see your calendar</p>
          <a
            href="/api/integrations/connect/google"
            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm rounded-lg transition-colors"
          >
            Connect Google
          </a>
        </div>
      )}

      {!loading && data?.connected && data.error && (
        <div className="text-red-400 text-sm p-3 bg-red-950/30 rounded-lg">
          Error: {data.error}
        </div>
      )}

      {!loading && data?.connected && !data.error && data.events.length === 0 && (
        <div className="text-center py-8 text-gray-500 text-sm">
          No upcoming events in the next 7 days
        </div>
      )}

      {!loading && data?.connected && !data.error && data.events.length > 0 && (
        <div className="space-y-4">
          {Object.entries(groupEventsByDay(data.events)).map(([day, events]) => (
            <div key={day}>
              <div className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
                {formatDay(day)}
              </div>
              <div className="space-y-2">
                {events.map((event) => (
                  <div
                    key={event.id}
                    className="flex items-start gap-3 p-3 bg-gray-800/50 rounded-lg hover:bg-gray-800 transition-colors"
                  >
                    <div className="w-1 h-full min-h-[2rem] bg-red-500 rounded-full flex-shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-gray-100 truncate">
                        {event.title}
                      </div>
                      <div className="text-xs text-gray-400 mt-0.5">
                        {formatTime(event.start, event.allDay)}
                        {!event.allDay && ` – ${formatTime(event.end)}`}
                      </div>
                      {event.location && (
                        <div className="text-xs text-gray-500 mt-0.5 truncate">
                          📍 {event.location}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
