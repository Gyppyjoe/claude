'use client'

import { useEffect, useState, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import CalendarWidget from '@/components/widgets/CalendarWidget'
import TasksWidget from '@/components/widgets/TasksWidget'
import FinanceWidget from '@/components/widgets/FinanceWidget'
import EmailWidget from '@/components/widgets/EmailWidget'
import ActivityWidget from '@/components/widgets/ActivityWidget'
import HealthWidget from '@/components/widgets/HealthWidget'
import AgentsWidget from '@/components/widgets/AgentsWidget'
import IntegrationsPage from '@/components/IntegrationsPage'

type Tab = 'dashboard' | 'integrations'

const SERVICE_NAMES: Record<string, string> = {
  google: 'Google',
  todoist: 'Todoist',
  plaid: 'Plaid',
  strava: 'Strava',
  garmin: 'Garmin Connect',
  marblism: 'Marblism',
}

function Toast({ message, onClose }: { message: string; onClose: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onClose, 4000)
    return () => clearTimeout(timer)
  }, [onClose])

  return (
    <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 bg-gray-800 border border-green-700 text-gray-100 px-4 py-3 rounded-xl shadow-2xl">
      <span className="text-green-400">✓</span>
      <span className="text-sm">{message}</span>
      <button onClick={onClose} className="text-gray-500 hover:text-gray-300 ml-2">
        ×
      </button>
    </div>
  )
}

function DashboardContent() {
  const [activeTab, setActiveTab] = useState<Tab>('dashboard')
  const [toast, setToast] = useState<string | null>(null)
  const searchParams = useSearchParams()

  useEffect(() => {
    const connected = searchParams.get('connected')
    const error = searchParams.get('error')

    if (connected) {
      const name = SERVICE_NAMES[connected] || connected
      setToast(`${name} connected successfully!`)
      // Clean up URL
      window.history.replaceState({}, '', '/')
    }

    if (error) {
      setToast(`Error: ${decodeURIComponent(error)}`)
      window.history.replaceState({}, '', '/')
    }
  }, [searchParams])

  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  return (
    <div className="min-h-screen bg-gray-950">
      {/* Header */}
      <header className="border-b border-gray-800 bg-gray-950/80 backdrop-blur-sm sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="text-2xl">🧠</span>
                <h1 className="text-xl font-bold text-gray-100">Life OS</h1>
              </div>
              <span className="text-gray-600 hidden sm:block">|</span>
              <span className="text-sm text-gray-400 hidden sm:block">{today}</span>
            </div>

            {/* Tab Navigation */}
            <nav className="flex gap-1">
              {(['dashboard', 'integrations'] as Tab[]).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-4 py-2 text-sm rounded-lg font-medium transition-colors capitalize ${
                    activeTab === tab
                      ? 'bg-gray-800 text-gray-100'
                      : 'text-gray-400 hover:text-gray-200 hover:bg-gray-900'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </nav>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {activeTab === 'dashboard' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
            {/* Column 1: Schedule & Tasks */}
            <div className="space-y-6">
              <CalendarWidget />
              <TasksWidget />
            </div>

            {/* Column 2: Communication & Finance */}
            <div className="space-y-6">
              <EmailWidget />
              <FinanceWidget />
            </div>

            {/* Column 3: Health & Activity & AI */}
            <div className="space-y-6 lg:col-span-2 xl:col-span-1">
              <HealthWidget />
              <ActivityWidget />
              <AgentsWidget />
            </div>
          </div>
        )}

        {activeTab === 'integrations' && <IntegrationsPage />}
      </main>

      {/* Toast Notification */}
      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
    </div>
  )
}

export default function Home() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-gray-500 text-sm">Loading...</div>
      </div>
    }>
      <DashboardContent />
    </Suspense>
  )
}
