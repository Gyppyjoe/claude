import type { Integration, TokenSet, Activity, HealthMetrics } from './base'
import { getIntegrationTokens, saveIntegrationTokens, getHealthMetrics, getActivities } from '../db'

// Garmin uses OAuth2 with PKCE. The Health API is push-based: Garmin pushes
// data to your webhook URL when a user's device syncs. We store incoming pushes
// in health_metrics table and serve them from there.
// Developer enrollment: https://developer.garmin.com/gc-developer-program/

async function getValidToken(): Promise<string | null> {
  const tokens = getIntegrationTokens('garmin')
  if (!tokens) return null

  if (tokens.expires_at && tokens.expires_at < Date.now() + 60_000) {
    if (!tokens.refresh_token) return null
    const fresh = await garminIntegration.refreshTokens(tokens.refresh_token)
    saveIntegrationTokens('garmin', fresh)
    return fresh.access_token
  }

  return tokens.access_token
}

export const garminIntegration: Integration = {
  id: 'garmin',
  name: 'Garmin Connect',
  description: 'Health metrics, sleep, stress & activities',
  icon: '⌚',
  color: 'teal',
  authType: 'oauth2',
  scopes: ['HEALTH_API'],

  getAuthUrl(state: string): string {
    const params = new URLSearchParams({
      client_id: process.env.GARMIN_CLIENT_ID!,
      redirect_uri: process.env.GARMIN_REDIRECT_URI!,
      response_type: 'code',
      scope: 'HEALTH_API',
      state,
    })
    return `https://connect.garmin.com/oauthConfirm?${params}`
  },

  async handleCallback(code: string): Promise<TokenSet> {
    const res = await fetch('https://connectapi.garmin.com/oauth-service/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: process.env.GARMIN_REDIRECT_URI!,
        client_id: process.env.GARMIN_CLIENT_ID!,
        client_secret: process.env.GARMIN_CLIENT_SECRET!,
      }),
    })
    const data = await res.json()
    return {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      // Garmin access tokens expire after ~3 months (in seconds)
      expires_at: data.expires_in ? Date.now() + data.expires_in * 1000 : undefined,
    }
  },

  async refreshTokens(refreshToken: string): Promise<TokenSet> {
    const res = await fetch('https://connectapi.garmin.com/oauth-service/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        client_id: process.env.GARMIN_CLIENT_ID!,
        client_secret: process.env.GARMIN_CLIENT_SECRET!,
      }),
    })
    const data = await res.json()
    return {
      access_token: data.access_token,
      refresh_token: data.refresh_token ?? refreshToken,
      expires_at: data.expires_in ? Date.now() + data.expires_in * 1000 : undefined,
    }
  },

  // Health metrics are populated via Garmin's push webhook (see /api/integrations/garmin-webhook).
  // This reads the locally stored data rather than polling Garmin's API.
  async fetchHealthMetrics(): Promise<HealthMetrics[]> {
    return getHealthMetrics(14)
  },

  // Activities: if an OAuth token is available (Option A), fetch from the Health API.
  // Otherwise fall back to the local SQLite table populated by scripts/garmin_sync.py (Option B).
  async fetchActivity(): Promise<Activity[]> {
    const token = await getValidToken()

    if (!token) {
      return getActivities(15)
    }

    const uploadStartTimeInSeconds = Math.floor((Date.now() - 30 * 24 * 3600 * 1000) / 1000)
    const uploadEndTimeInSeconds = Math.floor(Date.now() / 1000)

    const res = await fetch(
      `https://healthapi.garmin.com/wellness-api/rest/activities?uploadStartTimeInSeconds=${uploadStartTimeInSeconds}&uploadEndTimeInSeconds=${uploadEndTimeInSeconds}`,
      { headers: { Authorization: `Bearer ${token}` } }
    )

    if (!res.ok) return getActivities(15)
    const data = await res.json()

    return (data || []).slice(0, 15).map((a: Record<string, unknown>) => ({
      id: String(a.activityId ?? a.summaryId ?? Math.random()),
      name: (a.activityName as string) || (a.activityType as string) || 'Activity',
      type: (a.activityType as string) || 'Unknown',
      date: a.startTimeLocal as string || new Date((a.startTimeInSeconds as number) * 1000).toISOString(),
      duration: (a.durationInSeconds as number) || 0,
      distance: a.distanceInMeters as number | undefined,
      calories: a.activeKilocalories as number | undefined,
    }))
  },
}
