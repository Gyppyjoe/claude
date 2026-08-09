'use client'

import { useEffect, useState } from 'react'

interface IntegrationStatus {
  id: string
  name: string
  description: string
  icon: string
  color: string
  authType: string
  connected: boolean
}

const COLOR_CLASSES: Record<string, { bg: string; border: string; badge: string; btn: string; btnHover: string }> = {
  red: {
    bg: 'bg-red-950/30',
    border: 'border-red-900',
    badge: 'bg-red-900/50 text-red-400 border-red-800',
    btn: 'bg-red-600',
    btnHover: 'hover:bg-red-700',
  },
  green: {
    bg: 'bg-green-950/30',
    border: 'border-green-900',
    badge: 'bg-green-900/50 text-green-400 border-green-800',
    btn: 'bg-green-600',
    btnHover: 'hover:bg-green-700',
  },
  orange: {
    bg: 'bg-orange-950/30',
    border: 'border-orange-900',
    badge: 'bg-orange-900/50 text-orange-400 border-orange-800',
    btn: 'bg-orange-600',
    btnHover: 'hover:bg-orange-700',
  },
  blue: {
    bg: 'bg-blue-950/30',
    border: 'border-blue-900',
    badge: 'bg-blue-900/50 text-blue-400 border-blue-800',
    btn: 'bg-blue-600',
    btnHover: 'hover:bg-blue-700',
  },
  teal: {
    bg: 'bg-teal-950/30',
    border: 'border-teal-900',
    badge: 'bg-teal-900/50 text-teal-400 border-teal-800',
    btn: 'bg-teal-600',
    btnHover: 'hover:bg-teal-700',
  },
  purple: {
    bg: 'bg-purple-950/30',
    border: 'border-purple-900',
    badge: 'bg-purple-900/50 text-purple-400 border-purple-800',
    btn: 'bg-purple-600',
    btnHover: 'hover:bg-purple-700',
  },
}

// Garmin connects via the Python sync script, not OAuth
function GarminScriptInfo({ connected }: { connected: boolean }) {
  return (
    <div className="space-y-2">
      {connected ? (
        <p className="text-xs text-teal-400">
          ✓ Data synced. Re-run the script to refresh:
        </p>
      ) : (
        <p className="text-xs text-gray-400 mb-2">
          Sync via the included Python script — no OAuth approval needed.
        </p>
      )}
      <code className="block text-xs text-teal-300 bg-gray-950 px-3 py-2 rounded-lg font-mono">
        python scripts/garmin_sync.py --days 30
      </code>
      <p className="text-xs text-gray-600">
        First run will prompt for an email MFA code. Sessions persist automatically after that.
      </p>
    </div>
  )
}

// Marblism connects via API key (no OAuth redirect)
function MarblismKeyForm({ onSuccess }: { onSuccess: () => void }) {
  const [key, setKey] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const res = await fetch('/api/integrations/apikey/marblism', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key }),
      })
      const data = await res.json()
      if (data.ok) {
        onSuccess()
        setKey('')
      } else {
        setError(data.error || 'Failed to save')
      }
    } catch {
      setError('Network error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <input
        type="password"
        value={key}
        onChange={e => setKey(e.target.value)}
        placeholder="Paste your Marblism API key"
        className="w-full text-xs bg-gray-950 border border-gray-700 text-gray-100 px-3 py-2 rounded-lg focus:outline-none focus:border-purple-600 placeholder-gray-600"
      />
      <button
        type="submit"
        disabled={saving || !key.trim()}
        className="px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-sm rounded-lg transition-colors"
      >
        {saving ? 'Saving…' : 'Connect Marblism'}
      </button>
      {error && <p className="text-xs text-red-400">{error}</p>}
    </form>
  )
}

function PlaidConnectButton({ onSuccess }: { onSuccess: () => void }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handlePlaidConnect() {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/integrations/plaid-link')
      const data = await res.json()

      if (data.error) {
        setError(data.error)
        setLoading(false)
        return
      }

      // For sandbox/demo: show a message about Plaid Link requirements
      // In production, you'd load Plaid Link JS SDK and open the modal
      setError('Plaid Link requires the Plaid Link JS SDK. Add your PLAID credentials and the SDK to enable this.')
      setLoading(false)
    } catch (err) {
      setError('Failed to initialize Plaid')
      setLoading(false)
    }
  }

  return (
    <div>
      <button
        onClick={handlePlaidConnect}
        disabled={loading}
        className="px-4 py-2 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white text-sm rounded-lg transition-colors"
      >
        {loading ? 'Loading...' : 'Connect Plaid'}
      </button>
      {error && (
        <p className="text-xs text-yellow-400 mt-2 max-w-xs">{error}</p>
      )}
    </div>
  )
}

export default function IntegrationsPage() {
  const [integrations, setIntegrations] = useState<IntegrationStatus[]>([])
  const [loading, setLoading] = useState(true)
  const [disconnecting, setDisconnecting] = useState<string | null>(null)

  async function loadIntegrations() {
    try {
      const res = await fetch('/api/integrations/status')
      const data = await res.json()
      setIntegrations(data)
    } catch (err) {
      console.error('Failed to load integrations:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadIntegrations()
  }, [])

  async function handleDisconnect(id: string) {
    setDisconnecting(id)
    try {
      await fetch(`/api/integrations/disconnect/${id}`, { method: 'POST' })
      await loadIntegrations()
    } catch (err) {
      console.error('Failed to disconnect:', err)
    } finally {
      setDisconnecting(null)
    }
  }

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-32 bg-gray-900 rounded-xl border border-gray-800 animate-pulse" />
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-gray-100 mb-1">Integrations</h2>
        <p className="text-gray-500 text-sm">
          Connect your services to power the dashboard widgets.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {integrations.map((integration) => {
          const colors = COLOR_CLASSES[integration.color] || COLOR_CLASSES.blue

          return (
            <div
              key={integration.id}
              className={`p-5 rounded-xl border ${
                integration.connected
                  ? `${colors.bg} ${colors.border}`
                  : 'bg-gray-900 border-gray-800'
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="text-3xl">{integration.icon}</div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-gray-100">{integration.name}</h3>
                      {integration.connected && (
                        <span className={`text-xs px-2 py-0.5 rounded-full border ${colors.badge}`}>
                          Connected
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-gray-400 mt-0.5">{integration.description}</p>
                  </div>
                </div>
              </div>

              <div className="mt-4">
                {integration.id === 'garmin' ? (
                  <div className="space-y-3">
                    <GarminScriptInfo connected={integration.connected} />
                    {integration.connected && (
                      <button
                        onClick={() => handleDisconnect(integration.id)}
                        disabled={disconnecting === integration.id}
                        className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 disabled:opacity-50 text-gray-400 text-xs rounded-lg transition-colors border border-gray-700"
                      >
                        {disconnecting === integration.id ? 'Clearing…' : 'Clear connection'}
                      </button>
                    )}
                  </div>
                ) : integration.id === 'marblism' && !integration.connected ? (
                  <MarblismKeyForm onSuccess={loadIntegrations} />
                ) : integration.connected ? (
                  <button
                    onClick={() => handleDisconnect(integration.id)}
                    disabled={disconnecting === integration.id}
                    className="px-4 py-2 bg-gray-800 hover:bg-gray-700 disabled:opacity-50 text-gray-300 text-sm rounded-lg transition-colors border border-gray-700"
                  >
                    {disconnecting === integration.id ? 'Disconnecting...' : 'Disconnect'}
                  </button>
                ) : integration.id === 'plaid' ? (
                  <PlaidConnectButton onSuccess={loadIntegrations} />
                ) : (
                  <a
                    href={`/api/integrations/connect/${integration.id}`}
                    className={`inline-block px-4 py-2 ${colors.btn} ${colors.btnHover} text-white text-sm rounded-lg transition-colors`}
                  >
                    Connect {integration.name}
                  </a>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <div className="mt-8 p-4 bg-gray-900 rounded-xl border border-gray-800">
        <h3 className="text-sm font-medium text-gray-300 mb-2">Setup Instructions</h3>
        <div className="space-y-2 text-sm text-gray-500">
          <p>
            <strong className="text-gray-400">Google:</strong> Create OAuth credentials at{' '}
            <a href="https://console.cloud.google.com" target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline">
              console.cloud.google.com
            </a>. Enable Gmail API and Google Calendar API.
          </p>
          <p>
            <strong className="text-gray-400">Todoist:</strong> Create an app at{' '}
            <a href="https://developer.todoist.com" target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline">
              developer.todoist.com
            </a>.
          </p>
          <p>
            <strong className="text-gray-400">Plaid:</strong> Register at{' '}
            <a href="https://dashboard.plaid.com" target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline">
              dashboard.plaid.com
            </a>. Use sandbox mode for testing.
          </p>
          <p>
            <strong className="text-gray-400">Strava:</strong> Create an API application at{' '}
            <a href="https://www.strava.com/settings/api" target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline">
              strava.com/settings/api
            </a>.
          </p>
          <p>
            <strong className="text-gray-400">Garmin:</strong> Add{' '}
            <code className="bg-gray-800 px-1 rounded">GARMIN_EMAIL</code> and{' '}
            <code className="bg-gray-800 px-1 rounded">GARMIN_PASSWORD</code> to your{' '}
            <code className="bg-gray-800 px-1 rounded">.env</code>, then run{' '}
            <code className="bg-gray-800 px-1 rounded">pip install -r scripts/requirements.txt</code>{' '}
            and <code className="bg-gray-800 px-1 rounded">python scripts/garmin_sync.py</code>.
          </p>
          <p>
            <strong className="text-gray-400">Marblism:</strong> Enter your API key from the Marblism dashboard → Settings → API Keys.
            Also set <code className="bg-gray-800 px-1 rounded">MARBLISM_API_URL</code> in{' '}
            <code className="bg-gray-800 px-1 rounded">.env</code>.
          </p>
        </div>
        <p className="mt-3 text-xs text-gray-600">
          Copy <code className="bg-gray-800 px-1 rounded">.env.example</code> to{' '}
          <code className="bg-gray-800 px-1 rounded">.env.local</code> and fill in your credentials.
        </p>
      </div>
    </div>
  )
}
