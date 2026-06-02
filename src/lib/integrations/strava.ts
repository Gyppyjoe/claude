import type { Integration, TokenSet, Activity } from './base'

export const stravaIntegration: Integration = {
  id: 'strava',
  name: 'Strava',
  description: 'Activities & fitness',
  icon: '🏃',
  color: 'orange',
  authType: 'oauth2',
  scopes: ['read,activity:read'],

  getAuthUrl(state: string): string {
    const params = new URLSearchParams({
      client_id: process.env.STRAVA_CLIENT_ID!,
      redirect_uri: process.env.STRAVA_REDIRECT_URI!,
      response_type: 'code',
      approval_prompt: 'auto',
      scope: 'read,activity:read',
      state,
    })
    return `https://www.strava.com/oauth/authorize?${params}`
  },

  async handleCallback(code: string): Promise<TokenSet> {
    const res = await fetch('https://www.strava.com/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.STRAVA_CLIENT_ID!,
        client_secret: process.env.STRAVA_CLIENT_SECRET!,
        code,
        grant_type: 'authorization_code',
      }),
    })
    const data = await res.json()
    if (data.errors) throw new Error(data.message || 'Strava auth failed')
    return {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: (data.expires_at as number) * 1000,
    }
  },

  async refreshTokens(refreshToken: string): Promise<TokenSet> {
    const res = await fetch('https://www.strava.com/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.STRAVA_CLIENT_ID!,
        client_secret: process.env.STRAVA_CLIENT_SECRET!,
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
      }),
    })
    const data = await res.json()
    if (data.errors) throw new Error(data.message || 'Strava refresh failed')
    return {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: (data.expires_at as number) * 1000,
    }
  },

  async fetchActivity(): Promise<Activity[]> {
    const { getIntegrationTokens, saveIntegrationTokens } = await import('../db')
    let tokens = getIntegrationTokens('strava')
    if (!tokens) return []

    // Refresh if expired or expiring within 5 minutes
    if (tokens.expires_at && tokens.expires_at < Date.now() + 5 * 60 * 1000) {
      if (!tokens.refresh_token) return []
      tokens = await stravaIntegration.refreshTokens(tokens.refresh_token)
      saveIntegrationTokens('strava', tokens)
    }

    const after = Math.floor((Date.now() - 30 * 24 * 3600 * 1000) / 1000)
    const res = await fetch(
      `https://www.strava.com/api/v3/athlete/activities?per_page=10&after=${after}`,
      { headers: { Authorization: `Bearer ${tokens.access_token}` } }
    )
    if (!res.ok) return []

    const activities = await res.json()
    return (activities || []).map((a: Record<string, unknown>) => ({
      id: String(a.id),
      name: a.name as string,
      type: a.type as string,
      date: a.start_date as string,
      duration: a.moving_time as number,
      distance: a.distance as number | undefined,
      calories: a.calories as number | undefined,
    }))
  },
}
