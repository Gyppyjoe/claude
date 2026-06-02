export interface TokenSet {
  access_token: string
  refresh_token?: string
  expires_at?: number  // unix timestamp ms
}

export interface CalendarEvent {
  id: string
  title: string
  start: string  // ISO
  end: string    // ISO
  location?: string
  description?: string
  allDay?: boolean
}

export interface Task {
  id: string
  title: string
  description?: string
  due?: string  // ISO date
  priority: 0 | 1 | 2 | 3 | 4  // 0=none, 4=urgent
  completed: boolean
  project?: string
  labels?: string[]
}

export interface Email {
  id: string
  threadId: string
  subject: string
  from: string
  snippet: string
  date: string
  read: boolean
  labels: string[]
}

export interface Transaction {
  id: string
  amount: number
  currency: string
  date: string
  description: string
  category?: string
  accountId: string
  pending: boolean
}

export interface Account {
  id: string
  name: string
  type: string  // checking, savings, credit, investment
  balance: number
  currency: string
}

export interface Activity {
  id: string
  name: string
  type: string  // Run, Ride, Walk, etc
  date: string
  duration: number  // seconds
  distance?: number  // meters
  calories?: number
}

export interface HealthMetrics {
  date: string  // YYYY-MM-DD
  steps?: number
  heartRate?: { resting?: number; avg?: number; max?: number }
  sleep?: { durationSeconds: number; score?: number; deepSeconds?: number; lightSeconds?: number; remSeconds?: number }
  stress?: number       // 0-100
  bodyBattery?: number  // 0-100 Garmin proprietary
  hrv?: number          // ms RMSSD
  spo2?: number         // percentage
  calories?: number
  activeMinutes?: number
}

export interface AgentOutput {
  id: string
  agentName: string
  agentType: string   // content, social, email, research, etc.
  title: string
  content: string
  status: string      // completed, pending, failed, review
  createdAt: string   // ISO
  metadata?: Record<string, unknown>
}

export interface Integration {
  id: string
  name: string
  description: string
  icon: string  // emoji
  color: string  // tailwind color class e.g. "blue"
  authType: 'oauth2' | 'api_key'
  scopes?: string[]  // for OAuth2
  getAuthUrl(state: string): string
  handleCallback(code: string): Promise<TokenSet>
  refreshTokens(refreshToken: string): Promise<TokenSet>
  // Widget data fetchers
  fetchCalendarEvents?(): Promise<CalendarEvent[]>
  fetchTasks?(): Promise<Task[]>
  fetchEmails?(): Promise<Email[]>
  fetchTransactions?(): Promise<Transaction[]>
  fetchAccounts?(): Promise<Account[]>
  fetchActivity?(): Promise<Activity[]>
  fetchHealthMetrics?(): Promise<HealthMetrics[]>
  fetchAgentOutputs?(): Promise<AgentOutput[]>
}
