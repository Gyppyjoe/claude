'use client'

import { useEffect, useState } from 'react'
import type { Email } from '@/lib/integrations/base'

interface EmailResponse {
  emails: Email[]
  connected: boolean
  error?: string
}

function formatDate(dateStr: string): string {
  try {
    const date = new Date(dateStr)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffHours = diffMs / (1000 * 60 * 60)

    if (diffHours < 1) return `${Math.floor(diffMs / 60000)}m ago`
    if (diffHours < 24) return `${Math.floor(diffHours)}h ago`
    if (diffHours < 48) return 'Yesterday'
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  } catch {
    return ''
  }
}

function extractName(from: string): string {
  // Try to extract name from "Name <email@example.com>" format
  const match = from.match(/^([^<]+)/)
  if (match) return match[1].trim().replace(/"/g, '')
  return from.split('@')[0] || from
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

export default function EmailWidget() {
  const [data, setData] = useState<EmailResponse | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/widgets/email')
      .then((r) => r.json())
      .then(setData)
      .catch(() => setData({ emails: [], connected: false, error: 'Network error' }))
      .finally(() => setLoading(false))
  }, [])

  const unreadCount = data?.emails.filter((e) => !e.read).length || 0

  return (
    <div className="bg-gray-900 rounded-xl border border-gray-800 p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-gray-100 flex items-center gap-2">
          <span>📧</span>
          Inbox
          {unreadCount > 0 && (
            <span className="text-xs bg-red-600 text-white px-2 py-0.5 rounded-full">
              {unreadCount}
            </span>
          )}
        </h2>
        {data?.connected && (
          <span className="text-xs text-gray-500">Unread</span>
        )}
      </div>

      {loading && <SkeletonLoader />}

      {!loading && !data?.connected && (
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <div className="text-4xl mb-3">📧</div>
          <p className="text-gray-400 text-sm mb-4">Connect Google to see your inbox</p>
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

      {!loading && data?.connected && !data.error && data.emails.length === 0 && (
        <div className="text-center py-8 text-gray-500 text-sm">
          Inbox zero! 🎉
        </div>
      )}

      {!loading && data?.connected && !data.error && data.emails.length > 0 && (
        <div className="space-y-2">
          {data.emails.map((email) => (
            <div
              key={email.id}
              className={`p-3 rounded-lg border transition-colors ${
                !email.read
                  ? 'bg-gray-800/80 border-gray-700 hover:bg-gray-800'
                  : 'bg-gray-800/30 border-gray-800 hover:bg-gray-800/50'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  {!email.read && (
                    <div className="w-2 h-2 bg-red-500 rounded-full flex-shrink-0 mt-1" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-gray-100 truncate">
                        {extractName(email.from)}
                      </span>
                      <span className="text-xs text-gray-500 flex-shrink-0">
                        {formatDate(email.date)}
                      </span>
                    </div>
                    <div className="text-xs text-gray-300 truncate mt-0.5">
                      {email.subject || '(No subject)'}
                    </div>
                    <div className="text-xs text-gray-500 truncate mt-0.5">
                      {email.snippet}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
