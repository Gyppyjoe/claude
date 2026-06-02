'use client'

import { useEffect, useState } from 'react'
import type { Activity } from '@/lib/integrations/base'

interface ActivityResponse {
  activities: Activity[]
  connected: boolean
  error?: string
}

const ACTIVITY_ICONS: Record<string, string> = {
  Run: '🏃',
  Ride: '🚴',
  Walk: '🚶',
  Swim: '🏊',
  Hike: '🥾',
  WeightTraining: '🏋️',
  Yoga: '🧘',
  Workout: '💪',
  CrossCountrySkiing: '⛷️',
  AlpineSki: '🎿',
  Snowboard: '🏂',
  Kayaking: '🛶',
  Soccer: '⚽',
  Tennis: '🎾',
  Basketball: '🏀',
}

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  if (hours > 0) return `${hours}h ${minutes}m`
  return `${minutes}m`
}

function formatDistance(meters?: number): string | null {
  if (!meters) return null
  const km = meters / 1000
  const miles = meters / 1609.34
  if (miles < 0.5) return `${Math.round(meters)}m`
  return `${miles.toFixed(1)} mi`
}

function formatDate(iso: string): string {
  try {
    const date = new Date(iso)
    const now = new Date()
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24))
    if (diffDays === 0) return 'Today'
    if (diffDays === 1) return 'Yesterday'
    if (diffDays < 7) return `${diffDays}d ago`
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  } catch {
    return iso
  }
}

function SkeletonLoader() {
  return (
    <div className="space-y-2 animate-pulse">
      {[1, 2, 3].map((i) => (
        <div key={i} className="h-16 bg-gray-800 rounded-lg" />
      ))}
    </div>
  )
}

export default function ActivityWidget() {
  const [data, setData] = useState<ActivityResponse | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/widgets/activity')
      .then((r) => r.json())
      .then(setData)
      .catch(() => setData({ activities: [], connected: false, error: 'Network error' }))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="bg-gray-900 rounded-xl border border-gray-800 p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-gray-100 flex items-center gap-2">
          <span>🏃</span>
          Activities
        </h2>
        {data?.connected && data.activities.length > 0 && (
          <span className="text-xs text-gray-500">Last 30 days</span>
        )}
      </div>

      {loading && <SkeletonLoader />}

      {!loading && !data?.connected && (
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <div className="text-4xl mb-3">🏃</div>
          <p className="text-gray-400 text-sm mb-4">Connect Strava to see your activities</p>
          <a
            href="/api/integrations/connect/strava"
            className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white text-sm rounded-lg transition-colors"
          >
            Connect Strava
          </a>
        </div>
      )}

      {!loading && data?.connected && data.error && (
        <div className="text-red-400 text-sm p-3 bg-red-950/30 rounded-lg">
          Error: {data.error}
        </div>
      )}

      {!loading && data?.connected && !data.error && data.activities.length === 0 && (
        <div className="text-center py-8 text-gray-500 text-sm">
          No activities in the last 30 days
        </div>
      )}

      {!loading && data?.connected && !data.error && data.activities.length > 0 && (
        <div className="space-y-2">
          {data.activities.map((activity) => {
            const icon = ACTIVITY_ICONS[activity.type] || '🏅'
            const distance = formatDistance(activity.distance)

            return (
              <div
                key={activity.id}
                className="flex items-center gap-3 p-3 bg-gray-800/50 rounded-lg hover:bg-gray-800 transition-colors"
              >
                <div className="w-10 h-10 bg-orange-900/50 border border-orange-800 rounded-lg flex items-center justify-center text-xl flex-shrink-0">
                  {icon}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-gray-100 truncate">{activity.name}</div>
                  <div className="text-xs text-gray-400 mt-0.5">
                    {activity.type} · {formatDate(activity.date)}
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <div className="text-sm text-gray-100">{formatDuration(activity.duration)}</div>
                  {distance && (
                    <div className="text-xs text-orange-400">{distance}</div>
                  )}
                  {activity.calories && (
                    <div className="text-xs text-gray-500">{activity.calories} cal</div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
