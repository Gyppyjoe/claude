import type { Integration, TokenSet, AgentOutput } from './base'
import { getIntegrationTokens, saveAgentOutput, getAgentOutputs } from '../db'

// Marblism generates REST APIs for every workspace. Auth is API key-based.
// Set MARBLISM_API_URL to your workspace URL (e.g. https://myapp.marblism.com)
// and MARBLISM_API_KEY to your API key from the Marblism dashboard.
// The integration fetches AI agent task outputs from your workspace's API.

async function fetchFromMarblism<T>(path: string): Promise<T | null> {
  const tokens = getIntegrationTokens('marblism')
  if (!tokens) return null

  const baseUrl = (process.env.MARBLISM_API_URL || '').replace(/\/$/, '')
  const res = await fetch(`${baseUrl}${path}`, {
    headers: {
      Authorization: `Bearer ${tokens.access_token}`,
      'Content-Type': 'application/json',
    },
  })

  if (!res.ok) return null
  return res.json()
}

export const marblismIntegration: Integration = {
  id: 'marblism',
  name: 'Marblism',
  description: 'AI agent outputs & tasks',
  icon: '🤖',
  color: 'purple',
  authType: 'api_key',

  // API key auth — the "auth URL" opens the settings page for pasting the key
  getAuthUrl(_state: string): string {
    return `/integrations/marblism-connect`
  },

  // The "callback" for API key integrations receives the key directly
  async handleCallback(apiKey: string): Promise<TokenSet> {
    return { access_token: apiKey }
  },

  async refreshTokens(token: string): Promise<TokenSet> {
    return { access_token: token }
  },

  async fetchAgentOutputs(): Promise<AgentOutput[]> {
    // Try fetching from Marblism's generated API endpoints.
    // Marblism creates CRUD endpoints at /api/[model-name] for every model in your schema.
    // Common patterns for AI agent output models:
    const candidates = [
      '/api/agent-outputs',
      '/api/agentOutputs',
      '/api/ai-tasks',
      '/api/aiTasks',
      '/api/tasks',
      '/api/outputs',
    ]

    let raw: Record<string, unknown>[] | null = null
    for (const path of candidates) {
      const result = await fetchFromMarblism<Record<string, unknown>[]>(path)
      if (Array.isArray(result) && result.length >= 0) {
        raw = result
        break
      }
    }

    if (!raw) {
      // Fall back to locally cached outputs populated by previous syncs
      return getAgentOutputs(20)
    }

    // Normalize the Marblism response — field names vary by schema
    const outputs: AgentOutput[] = raw.slice(0, 50).map((item) => {
      const output: AgentOutput = {
        id: String(item.id ?? item._id ?? Math.random()),
        agentName: String(item.agentName ?? item.agent_name ?? item.agent ?? 'AI Agent'),
        agentType: String(item.agentType ?? item.agent_type ?? item.type ?? 'general'),
        title: String(item.title ?? item.name ?? item.subject ?? 'Untitled'),
        content: String(item.content ?? item.output ?? item.result ?? item.body ?? ''),
        status: String(item.status ?? 'completed'),
        createdAt: String(item.createdAt ?? item.created_at ?? item.date ?? new Date().toISOString()),
        metadata: typeof item.metadata === 'object' ? item.metadata as Record<string, unknown> : undefined,
      }
      // Persist to local DB so we have a cache even if the API is unreachable later
      saveAgentOutput(output)
      return output
    })

    return outputs
  },
}
