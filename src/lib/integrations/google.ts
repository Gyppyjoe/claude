import type { Integration, TokenSet, CalendarEvent, Email } from './base'
import { getIntegrationTokens, saveIntegrationTokens } from '../db'

async function getAndRefreshTokens(id: string): Promise<TokenSet> {
  const tokens = getIntegrationTokens(id)
  if (!tokens) throw new Error(`Integration ${id} not connected`)

  // Refresh if expired or expiring within 5 minutes
  if (tokens.expires_at && tokens.expires_at < Date.now() + 5 * 60 * 1000) {
    if (!tokens.refresh_token) throw new Error('No refresh token available')
    const refreshed = await googleIntegration.refreshTokens(tokens.refresh_token)
    saveIntegrationTokens(id, refreshed)
    return refreshed
  }

  return tokens
}

export const googleIntegration: Integration = {
  id: 'google',
  name: 'Google',
  description: 'Gmail + Google Calendar',
  icon: '📧',
  color: 'red',
  authType: 'oauth2',
  scopes: [
    'https://www.googleapis.com/auth/gmail.readonly',
    'https://www.googleapis.com/auth/calendar.readonly',
    'https://www.googleapis.com/auth/calendar.events',
  ],

  getAuthUrl(state: string): string {
    const params = new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      redirect_uri: process.env.GOOGLE_REDIRECT_URI!,
      response_type: 'code',
      scope: this.scopes!.join(' '),
      access_type: 'offline',
      prompt: 'consent',
      state,
    })
    return `https://accounts.google.com/o/oauth2/v2/auth?${params}`
  },

  async handleCallback(code: string): Promise<TokenSet> {
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: process.env.GOOGLE_REDIRECT_URI!,
        grant_type: 'authorization_code',
      }),
    })
    const data = await res.json()
    if (data.error) throw new Error(data.error_description || data.error)
    return {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: Date.now() + data.expires_in * 1000,
    }
  },

  async refreshTokens(refreshToken: string): Promise<TokenSet> {
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        refresh_token: refreshToken,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        grant_type: 'refresh_token',
      }),
    })
    const data = await res.json()
    if (data.error) throw new Error(data.error_description || data.error)
    return {
      access_token: data.access_token,
      refresh_token: refreshToken,
      expires_at: Date.now() + data.expires_in * 1000,
    }
  },

  async fetchCalendarEvents(): Promise<CalendarEvent[]> {
    const tokens = await getAndRefreshTokens('google')
    const timeMin = new Date().toISOString()
    const timeMax = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString()
    const params = new URLSearchParams({
      timeMin,
      timeMax,
      singleEvents: 'true',
      orderBy: 'startTime',
      maxResults: '20',
    })
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params}`,
      { headers: { Authorization: `Bearer ${tokens.access_token}` } }
    )
    const data = await res.json()
    if (data.error) throw new Error(data.error.message)
    return (data.items || []).map((e: Record<string, unknown>) => {
      const start = e.start as Record<string, string> | undefined
      const end = e.end as Record<string, string> | undefined
      return {
        id: e.id as string,
        title: (e.summary as string) || '(No title)',
        start: start?.dateTime || start?.date || '',
        end: end?.dateTime || end?.date || '',
        location: e.location as string | undefined,
        description: e.description as string | undefined,
        allDay: !start?.dateTime,
      }
    })
  },

  async fetchEmails(): Promise<Email[]> {
    const tokens = await getAndRefreshTokens('google')

    // List unread messages
    const listRes = await fetch(
      'https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=10&labelIds=INBOX&q=is:unread',
      { headers: { Authorization: `Bearer ${tokens.access_token}` } }
    )
    const listData = await listRes.json()
    if (!listData.messages) return []

    // Fetch each message metadata
    const messages = await Promise.all(
      (listData.messages as Array<{ id: string; threadId: string }>).slice(0, 10).map(async (m) => {
        const msgRes = await fetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
          { headers: { Authorization: `Bearer ${tokens.access_token}` } }
        )
        return msgRes.json()
      })
    )

    return messages.map((m: Record<string, unknown>) => {
      const headers = (m.payload as Record<string, unknown>)?.headers as Array<{ name: string; value: string }> || []
      const get = (name: string) => headers.find((h) => h.name === name)?.value || ''
      const labelIds = m.labelIds as string[] || []
      return {
        id: m.id as string,
        threadId: m.threadId as string,
        subject: get('Subject'),
        from: get('From'),
        snippet: (m.snippet as string) || '',
        date: get('Date'),
        read: !labelIds.includes('UNREAD'),
        labels: labelIds,
      }
    })
  },
}
