import Database from 'better-sqlite3'
import path from 'path'
import fs from 'fs'
import type { TokenSet } from './integrations/base'

const DATA_DIR = path.join(process.cwd(), 'data')

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true })
}

const DB_PATH = path.join(DATA_DIR, 'life-os.db')

let _db: Database.Database | null = null

function getDb(): Database.Database {
  if (!_db) {
    _db = new Database(DB_PATH)
    _db.pragma('journal_mode = WAL')
    initSchema(_db)
  }
  return _db
}

function initSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS integrations (
      id TEXT PRIMARY KEY,
      access_token TEXT NOT NULL,
      refresh_token TEXT,
      expires_at INTEGER,
      extra TEXT,
      connected_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cache (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sync_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      integration_id TEXT NOT NULL,
      widget TEXT NOT NULL,
      status TEXT NOT NULL,
      message TEXT,
      ran_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS health_metrics (
      date TEXT PRIMARY KEY,
      steps INTEGER,
      heart_rate_resting INTEGER,
      heart_rate_avg INTEGER,
      heart_rate_max INTEGER,
      sleep_duration_seconds INTEGER,
      sleep_score INTEGER,
      sleep_deep_seconds INTEGER,
      sleep_light_seconds INTEGER,
      sleep_rem_seconds INTEGER,
      stress INTEGER,
      body_battery INTEGER,
      hrv REAL,
      spo2 REAL,
      calories INTEGER,
      active_minutes INTEGER,
      source TEXT NOT NULL DEFAULT 'garmin',
      synced_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS agent_outputs (
      id TEXT PRIMARY KEY,
      agent_name TEXT NOT NULL,
      agent_type TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'completed',
      created_at TEXT NOT NULL,
      metadata TEXT,
      source TEXT NOT NULL DEFAULT 'marblism',
      synced_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS activities (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      date TEXT NOT NULL,
      duration_seconds INTEGER NOT NULL DEFAULT 0,
      distance_meters REAL,
      calories INTEGER,
      source TEXT NOT NULL DEFAULT 'garmin',
      synced_at INTEGER NOT NULL
    );
  `)
}

export function getIntegrationTokens(id: string): TokenSet | null {
  const db = getDb()
  const row = db.prepare('SELECT access_token, refresh_token, expires_at FROM integrations WHERE id = ?').get(id) as {
    access_token: string
    refresh_token: string | null
    expires_at: number | null
  } | undefined

  if (!row) return null

  return {
    access_token: row.access_token,
    refresh_token: row.refresh_token ?? undefined,
    expires_at: row.expires_at ?? undefined,
  }
}

export function saveIntegrationTokens(id: string, tokens: TokenSet, extra?: Record<string, unknown>): void {
  const db = getDb()
  const now = Date.now()
  db.prepare(`
    INSERT INTO integrations (id, access_token, refresh_token, expires_at, extra, connected_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      access_token = excluded.access_token,
      refresh_token = COALESCE(excluded.refresh_token, refresh_token),
      expires_at = excluded.expires_at,
      extra = excluded.extra,
      updated_at = excluded.updated_at
  `).run(
    id,
    tokens.access_token,
    tokens.refresh_token ?? null,
    tokens.expires_at ?? null,
    extra ? JSON.stringify(extra) : null,
    now,
    now
  )
}

export function disconnectIntegration(id: string): void {
  const db = getDb()
  db.prepare('DELETE FROM integrations WHERE id = ?').run(id)
}

export function isConnected(id: string): boolean {
  const db = getDb()
  const row = db.prepare('SELECT id FROM integrations WHERE id = ?').get(id)
  return !!row
}

export function getCached<T>(key: string): T | null {
  const db = getDb()
  const row = db.prepare('SELECT value, expires_at FROM cache WHERE key = ?').get(key) as {
    value: string
    expires_at: number
  } | undefined

  if (!row) return null
  if (row.expires_at < Date.now()) {
    db.prepare('DELETE FROM cache WHERE key = ?').run(key)
    return null
  }

  try {
    return JSON.parse(row.value) as T
  } catch {
    return null
  }
}

export function setCache(key: string, value: unknown, ttlSeconds: number): void {
  const db = getDb()
  const expiresAt = Date.now() + ttlSeconds * 1000
  db.prepare(`
    INSERT INTO cache (key, value, expires_at)
    VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, expires_at = excluded.expires_at
  `).run(key, JSON.stringify(value), expiresAt)
}

export function saveHealthMetrics(metrics: import('./integrations/base').HealthMetrics, source = 'garmin'): void {
  const db = getDb()
  db.prepare(`
    INSERT INTO health_metrics (
      date, steps, heart_rate_resting, heart_rate_avg, heart_rate_max,
      sleep_duration_seconds, sleep_score, sleep_deep_seconds, sleep_light_seconds, sleep_rem_seconds,
      stress, body_battery, hrv, spo2, calories, active_minutes, source, synced_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(date) DO UPDATE SET
      steps = COALESCE(excluded.steps, steps),
      heart_rate_resting = COALESCE(excluded.heart_rate_resting, heart_rate_resting),
      heart_rate_avg = COALESCE(excluded.heart_rate_avg, heart_rate_avg),
      heart_rate_max = COALESCE(excluded.heart_rate_max, heart_rate_max),
      sleep_duration_seconds = COALESCE(excluded.sleep_duration_seconds, sleep_duration_seconds),
      sleep_score = COALESCE(excluded.sleep_score, sleep_score),
      sleep_deep_seconds = COALESCE(excluded.sleep_deep_seconds, sleep_deep_seconds),
      sleep_light_seconds = COALESCE(excluded.sleep_light_seconds, sleep_light_seconds),
      sleep_rem_seconds = COALESCE(excluded.sleep_rem_seconds, sleep_rem_seconds),
      stress = COALESCE(excluded.stress, stress),
      body_battery = COALESCE(excluded.body_battery, body_battery),
      hrv = COALESCE(excluded.hrv, hrv),
      spo2 = COALESCE(excluded.spo2, spo2),
      calories = COALESCE(excluded.calories, calories),
      active_minutes = COALESCE(excluded.active_minutes, active_minutes),
      synced_at = excluded.synced_at
  `).run(
    metrics.date,
    metrics.steps ?? null,
    metrics.heartRate?.resting ?? null,
    metrics.heartRate?.avg ?? null,
    metrics.heartRate?.max ?? null,
    metrics.sleep?.durationSeconds ?? null,
    metrics.sleep?.score ?? null,
    metrics.sleep?.deepSeconds ?? null,
    metrics.sleep?.lightSeconds ?? null,
    metrics.sleep?.remSeconds ?? null,
    metrics.stress ?? null,
    metrics.bodyBattery ?? null,
    metrics.hrv ?? null,
    metrics.spo2 ?? null,
    metrics.calories ?? null,
    metrics.activeMinutes ?? null,
    source,
    Date.now()
  )
}

export function getHealthMetrics(days = 7): import('./integrations/base').HealthMetrics[] {
  const db = getDb()
  const since = new Date(Date.now() - days * 24 * 3600 * 1000).toISOString().split('T')[0]
  const rows = db.prepare(`
    SELECT * FROM health_metrics WHERE date >= ? ORDER BY date DESC
  `).all(since) as Record<string, unknown>[]
  return rows.map(r => ({
    date: r.date as string,
    steps: r.steps as number | undefined,
    heartRate: (r.heart_rate_resting || r.heart_rate_avg || r.heart_rate_max) ? {
      resting: r.heart_rate_resting as number | undefined,
      avg: r.heart_rate_avg as number | undefined,
      max: r.heart_rate_max as number | undefined,
    } : undefined,
    sleep: r.sleep_duration_seconds ? {
      durationSeconds: r.sleep_duration_seconds as number,
      score: r.sleep_score as number | undefined,
      deepSeconds: r.sleep_deep_seconds as number | undefined,
      lightSeconds: r.sleep_light_seconds as number | undefined,
      remSeconds: r.sleep_rem_seconds as number | undefined,
    } : undefined,
    stress: r.stress as number | undefined,
    bodyBattery: r.body_battery as number | undefined,
    hrv: r.hrv as number | undefined,
    spo2: r.spo2 as number | undefined,
    calories: r.calories as number | undefined,
    activeMinutes: r.active_minutes as number | undefined,
  }))
}

export function saveAgentOutput(output: import('./integrations/base').AgentOutput, source = 'marblism'): void {
  const db = getDb()
  db.prepare(`
    INSERT INTO agent_outputs (id, agent_name, agent_type, title, content, status, created_at, metadata, source, synced_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      status = excluded.status,
      content = excluded.content,
      metadata = excluded.metadata,
      synced_at = excluded.synced_at
  `).run(
    output.id,
    output.agentName,
    output.agentType,
    output.title,
    output.content,
    output.status,
    output.createdAt,
    output.metadata ? JSON.stringify(output.metadata) : null,
    source,
    Date.now()
  )
}

export function getAgentOutputs(limit = 20): import('./integrations/base').AgentOutput[] {
  const db = getDb()
  const rows = db.prepare(`
    SELECT * FROM agent_outputs ORDER BY created_at DESC LIMIT ?
  `).all(limit) as Record<string, unknown>[]
  return rows.map(r => ({
    id: r.id as string,
    agentName: r.agent_name as string,
    agentType: r.agent_type as string,
    title: r.title as string,
    content: r.content as string,
    status: r.status as string,
    createdAt: r.created_at as string,
    metadata: r.metadata ? JSON.parse(r.metadata as string) : undefined,
  }))
}

export function saveActivity(activity: import('./integrations/base').Activity, source = 'garmin'): void {
  const db = getDb()
  db.prepare(`
    INSERT INTO activities (id, name, type, date, duration_seconds, distance_meters, calories, source, synced_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      type = excluded.type,
      date = excluded.date,
      duration_seconds = excluded.duration_seconds,
      distance_meters = COALESCE(excluded.distance_meters, distance_meters),
      calories = COALESCE(excluded.calories, calories),
      synced_at = excluded.synced_at
  `).run(
    activity.id,
    activity.name,
    activity.type,
    activity.date,
    activity.duration,
    activity.distance ?? null,
    activity.calories ?? null,
    source,
    Date.now()
  )
}

export function getActivities(limit = 15): import('./integrations/base').Activity[] {
  const db = getDb()
  const rows = db.prepare(
    'SELECT * FROM activities ORDER BY date DESC LIMIT ?'
  ).all(limit) as Record<string, unknown>[]
  return rows.map(r => ({
    id: r.id as string,
    name: r.name as string,
    type: r.type as string,
    date: r.date as string,
    duration: r.duration_seconds as number,
    distance: r.distance_meters as number | undefined,
    calories: r.calories as number | undefined,
  }))
}

export function logSync(integrationId: string, widget: string, status: string, message?: string): void {
  const db = getDb()
  db.prepare('INSERT INTO sync_log (integration_id, widget, status, message, ran_at) VALUES (?, ?, ?, ?, ?)').run(
    integrationId,
    widget,
    status,
    message ?? null,
    Date.now()
  )
}
