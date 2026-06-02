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
