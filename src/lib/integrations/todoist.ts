import type { Integration, TokenSet, Task } from './base'

export const todoistIntegration: Integration = {
  id: 'todoist',
  name: 'Todoist',
  description: 'Tasks & projects',
  icon: '✅',
  color: 'red',
  authType: 'oauth2',
  scopes: ['data:read'],

  getAuthUrl(state: string): string {
    const params = new URLSearchParams({
      client_id: process.env.TODOIST_CLIENT_ID!,
      scope: 'data:read',
      state,
    })
    return `https://todoist.com/oauth/authorize?${params}`
  },

  async handleCallback(code: string): Promise<TokenSet> {
    const res = await fetch('https://todoist.com/oauth/access_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.TODOIST_CLIENT_ID!,
        client_secret: process.env.TODOIST_CLIENT_SECRET!,
        code,
        redirect_uri: process.env.TODOIST_REDIRECT_URI!,
      }),
    })
    const data = await res.json()
    if (data.error) throw new Error(data.error)
    return { access_token: data.access_token }
  },

  async refreshTokens(refreshToken: string): Promise<TokenSet> {
    // Todoist tokens don't expire
    return { access_token: refreshToken }
  },

  async fetchTasks(): Promise<Task[]> {
    const { getIntegrationTokens } = await import('../db')
    const tokens = getIntegrationTokens('todoist')
    if (!tokens) return []

    const res = await fetch('https://api.todoist.com/rest/v2/tasks?filter=today|overdue', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    })
    if (!res.ok) return []

    const tasks = await res.json()
    return tasks.map((t: Record<string, unknown>) => {
      const due = t.due as Record<string, string> | null
      return {
        id: t.id as string,
        title: t.content as string,
        description: (t.description as string) || undefined,
        due: due?.date || undefined,
        priority: t.priority as 0 | 1 | 2 | 3 | 4,
        completed: (t.is_completed as boolean) || false,
        project: (t.project_id as string) || undefined,
        labels: (t.labels as string[]) || [],
      }
    })
  },
}
