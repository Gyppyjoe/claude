'use client'

import { useEffect, useState } from 'react'
import type { AgentOutput } from '@/lib/integrations/base'

interface AgentsResponse {
  outputs: AgentOutput[]
  connected: boolean
  error?: string
}

const TYPE_COLORS: Record<string, string> = {
  content:    'text-purple-400 bg-purple-950/40 border-purple-800',
  social:     'text-blue-400 bg-blue-950/40 border-blue-800',
  email:      'text-red-400 bg-red-950/40 border-red-800',
  research:   'text-yellow-400 bg-yellow-950/40 border-yellow-800',
  general:    'text-gray-400 bg-gray-800/40 border-gray-700',
  campaign:   'text-orange-400 bg-orange-950/40 border-orange-800',
  blog:       'text-green-400 bg-green-950/40 border-green-800',
}

const STATUS_STYLES: Record<string, string> = {
  completed: 'text-green-400',
  pending:   'text-yellow-400',
  failed:    'text-red-400',
  review:    'text-blue-400',
}

function formatDate(iso: string): string {
  try {
    const d = new Date(iso)
    const now = new Date()
    const diffMs = now.getTime() - d.getTime()
    const diffH = Math.floor(diffMs / 3600000)
    if (diffH < 1)  return 'Just now'
    if (diffH < 24) return `${diffH}h ago`
    const diffD = Math.floor(diffH / 24)
    if (diffD < 7)  return `${diffD}d ago`
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  } catch {
    return iso
  }
}

function AgentCard({ output }: { output: AgentOutput }) {
  const [expanded, setExpanded] = useState(false)
  const typeColor = TYPE_COLORS[output.agentType.toLowerCase()] ?? TYPE_COLORS.general
  const statusColor = STATUS_STYLES[output.status] ?? 'text-gray-400'
  const preview = output.content.length > 140 ? output.content.slice(0, 140) + '…' : output.content

  return (
    <div className="p-3 bg-gray-800/50 rounded-lg hover:bg-gray-800 transition-colors">
      <div className="flex items-start justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className={`text-xs px-1.5 py-0.5 rounded border font-medium ${typeColor}`}>
            {output.agentType}
          </span>
          <span className="text-xs text-gray-500">{output.agentName}</span>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className={`text-xs ${statusColor}`}>{output.status}</span>
          <span className="text-xs text-gray-600">{formatDate(output.createdAt)}</span>
        </div>
      </div>

      <div className="text-sm font-medium text-gray-100 mb-1">{output.title}</div>

      <div className="text-xs text-gray-400 leading-relaxed">
        {expanded ? output.content : preview}
      </div>

      {output.content.length > 140 && (
        <button
          onClick={() => setExpanded(e => !e)}
          className="text-xs text-purple-400 hover:text-purple-300 mt-1.5 transition-colors"
        >
          {expanded ? 'Show less' : 'Show more'}
        </button>
      )}
    </div>
  )
}

export default function AgentsWidget() {
  const [data, setData] = useState<AgentsResponse | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/widgets/agents')
      .then(r => r.json())
      .then(setData)
      .catch(() => setData({ outputs: [], connected: false, error: 'Network error' }))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="bg-gray-900 rounded-xl border border-gray-800 p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-gray-100 flex items-center gap-2">
          <span>🤖</span>
          AI Agents
        </h2>
        {data?.connected && data.outputs.length > 0 && (
          <span className="text-xs text-gray-500">{data.outputs.length} outputs</span>
        )}
      </div>

      {loading && (
        <div className="space-y-2 animate-pulse">
          {[1, 2, 3].map(i => <div key={i} className="h-20 bg-gray-800 rounded-lg" />)}
        </div>
      )}

      {!loading && !data?.connected && (
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <div className="text-4xl mb-3">🤖</div>
          <p className="text-gray-400 text-sm mb-4">Connect Marblism to see AI agent outputs</p>
          <a
            href="/?tab=integrations"
            className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-sm rounded-lg transition-colors"
          >
            Connect Marblism
          </a>
        </div>
      )}

      {!loading && data?.connected && data.error && (
        <div className="text-red-400 text-sm p-3 bg-red-950/30 rounded-lg">{data.error}</div>
      )}

      {!loading && data?.connected && !data.error && data.outputs.length === 0 && (
        <div className="text-center py-8 text-gray-500 text-sm">No agent outputs found</div>
      )}

      {!loading && data?.connected && !data.error && data.outputs.length > 0 && (
        <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
          {data.outputs.map(output => (
            <AgentCard key={output.id} output={output} />
          ))}
        </div>
      )}
    </div>
  )
}
