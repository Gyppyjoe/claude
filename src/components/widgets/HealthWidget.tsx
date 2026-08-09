'use client'

import { useEffect, useState } from 'react'
import type { HealthMetrics } from '@/lib/integrations/base'

interface HealthResponse {
  metrics: HealthMetrics[]
  connected: boolean
  error?: string
}

function formatDuration(seconds?: number): string {
  if (!seconds) return '—'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  return h > 0 ? `${h}h ${m}m` : `${m}m`
}

function Stat({ label, value, unit, icon, color = 'text-gray-100' }: {
  label: string; value: string | number | undefined; unit?: string; icon: string; color?: string
}) {
  return (
    <div className="flex items-center gap-3 p-3 bg-gray-800/50 rounded-lg">
      <span className="text-xl w-7 flex-shrink-0 text-center">{icon}</span>
      <div className="flex-1 min-w-0">
        <div className="text-xs text-gray-500 uppercase tracking-wide">{label}</div>
        <div className={`text-sm font-semibold mt-0.5 ${color}`}>
          {value != null ? (
            <>{value}{unit && <span className="text-xs font-normal text-gray-400 ml-1">{unit}</span>}</>
          ) : (
            <span className="text-gray-600">—</span>
          )}
        </div>
      </div>
    </div>
  )
}

function BodyBatteryBar({ value }: { value?: number }) {
  if (value == null) return null
  const color = value >= 70 ? 'bg-green-500' : value >= 40 ? 'bg-yellow-500' : 'bg-red-500'
  return (
    <div className="flex items-center gap-3 p-3 bg-gray-800/50 rounded-lg">
      <span className="text-xl w-7 flex-shrink-0 text-center">⚡</span>
      <div className="flex-1">
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs text-gray-500 uppercase tracking-wide">Body Battery</span>
          <span className="text-sm font-semibold text-gray-100">{value}</span>
        </div>
        <div className="h-1.5 bg-gray-700 rounded-full overflow-hidden">
          <div className={`h-full ${color} rounded-full transition-all`} style={{ width: `${value}%` }} />
        </div>
      </div>
    </div>
  )
}

function StepsBars({ metrics }: { metrics: HealthMetrics[] }) {
  const days = metrics.slice(0, 7).reverse()
  if (!days.some(d => d.steps)) return null
  const max = Math.max(...days.map(d => d.steps ?? 0), 1)
  return (
    <div className="mt-4">
      <div className="text-xs text-gray-500 uppercase tracking-wide mb-2">Steps — 7 days</div>
      <div className="flex items-end gap-1 h-10">
        {days.map((d, i) => {
          const pct = ((d.steps ?? 0) / max) * 100
          const goal = 10000
          const hit = (d.steps ?? 0) >= goal
          return (
            <div key={i} className="flex-1 flex flex-col items-center gap-0.5" title={`${d.date}: ${d.steps?.toLocaleString() ?? '—'} steps`}>
              <div className="w-full rounded-sm" style={{ height: `${Math.max(pct, 4)}%`, background: hit ? '#22c55e' : '#374151' }} />
            </div>
          )
        })}
      </div>
      <div className="flex justify-between mt-1">
        {days.map((d, i) => (
          <div key={i} className="flex-1 text-center text-xs text-gray-600">
            {new Date(d.date).toLocaleDateString('en-US', { weekday: 'narrow' })}
          </div>
        ))}
      </div>
    </div>
  )
}

export default function HealthWidget() {
  const [data, setData] = useState<HealthResponse | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/widgets/health')
      .then(r => r.json())
      .then(setData)
      .catch(() => setData({ metrics: [], connected: false, error: 'Network error' }))
      .finally(() => setLoading(false))
  }, [])

  const today = data?.metrics[0]

  return (
    <div className="bg-gray-900 rounded-xl border border-gray-800 p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-gray-100 flex items-center gap-2">
          <span>⌚</span>
          Health
        </h2>
        {data?.connected && today && (
          <span className="text-xs text-gray-500">
            {new Date(today.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
          </span>
        )}
      </div>

      {loading && (
        <div className="space-y-2 animate-pulse">
          {[1, 2, 3, 4].map(i => <div key={i} className="h-12 bg-gray-800 rounded-lg" />)}
        </div>
      )}

      {!loading && !data?.connected && (
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <div className="text-4xl mb-3">⌚</div>
          <p className="text-gray-400 text-sm mb-3">Sync your Garmin data to see health metrics</p>
          <code className="text-xs text-teal-400 bg-gray-800 px-3 py-2 rounded-lg">
            python scripts/garmin_sync.py
          </code>
        </div>
      )}

      {!loading && data?.connected && data.error && (
        <div className="text-red-400 text-sm p-3 bg-red-950/30 rounded-lg">{data.error}</div>
      )}

      {!loading && data?.connected && !data.error && !today && (
        <div className="text-center py-6 text-gray-500 text-sm">
          No data yet — run <code className="text-teal-400">python scripts/garmin_sync.py</code>
        </div>
      )}

      {!loading && data?.connected && today && (
        <div className="space-y-2">
          <Stat icon="👟" label="Steps" value={today.steps?.toLocaleString()} color="text-gray-100" />
          <Stat icon="😴" label="Sleep" value={formatDuration(today.sleep?.durationSeconds)}
            unit={today.sleep?.score ? `score ${today.sleep.score}` : undefined} />
          <Stat icon="❤️" label="Resting HR" value={today.heartRate?.resting} unit="bpm" color="text-red-400" />
          <Stat icon="🧘" label="Stress" value={today.stress} unit="/ 100"
            color={!today.stress ? 'text-gray-100' : today.stress < 30 ? 'text-green-400' : today.stress < 60 ? 'text-yellow-400' : 'text-red-400'} />
          <BodyBatteryBar value={today.bodyBattery} />
          {today.hrv != null && (
            <Stat icon="📊" label="HRV" value={Math.round(today.hrv)} unit="ms RMSSD" color="text-teal-400" />
          )}
          {today.spo2 != null && (
            <Stat icon="🫁" label="SpO2" value={today.spo2.toFixed(1)} unit="%" />
          )}
          {data.metrics.length > 1 && <StepsBars metrics={data.metrics} />}
        </div>
      )}
    </div>
  )
}
