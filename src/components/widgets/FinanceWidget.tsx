'use client'

import { useEffect, useState } from 'react'
import type { Transaction, Account } from '@/lib/integrations/base'

interface FinanceResponse {
  transactions: Transaction[]
  accounts: Account[]
  netWorth: number
  connected: boolean
  error?: string
}

function formatCurrency(amount: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount)
}

function formatDate(iso: string): string {
  try {
    return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  } catch {
    return iso
  }
}

const ACCOUNT_ICONS: Record<string, string> = {
  checking: '🏦',
  savings: '💰',
  credit: '💳',
  investment: '📈',
  depository: '🏦',
  loan: '📋',
}

function getCategorySpending(transactions: Transaction[]): Array<{ category: string; total: number }> {
  const map: Record<string, number> = {}
  for (const t of transactions) {
    if (t.amount > 0) { // positive = spending in Plaid
      const cat = t.category || 'Other'
      map[cat] = (map[cat] || 0) + t.amount
    }
  }
  return Object.entries(map)
    .map(([category, total]) => ({ category, total }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5)
}

function SkeletonLoader() {
  return (
    <div className="space-y-3 animate-pulse">
      <div className="h-10 bg-gray-800 rounded-lg" />
      <div className="grid grid-cols-2 gap-2">
        <div className="h-16 bg-gray-800 rounded-lg" />
        <div className="h-16 bg-gray-800 rounded-lg" />
      </div>
      <div className="space-y-2">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-10 bg-gray-800 rounded-lg" />
        ))}
      </div>
    </div>
  )
}

export default function FinanceWidget() {
  const [data, setData] = useState<FinanceResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'accounts' | 'transactions' | 'spending'>('accounts')

  useEffect(() => {
    fetch('/api/widgets/finance')
      .then((r) => r.json())
      .then(setData)
      .catch(() => setData({ transactions: [], accounts: [], netWorth: 0, connected: false, error: 'Network error' }))
      .finally(() => setLoading(false))
  }, [])

  const categorySpending = data ? getCategorySpending(data.transactions) : []
  const maxSpending = categorySpending.length > 0 ? categorySpending[0].total : 1

  return (
    <div className="bg-gray-900 rounded-xl border border-gray-800 p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-gray-100 flex items-center gap-2">
          <span>💳</span>
          Finance
        </h2>
        {data?.connected && (
          <span className="text-xs text-gray-500">30 day view</span>
        )}
      </div>

      {loading && <SkeletonLoader />}

      {!loading && !data?.connected && (
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <div className="text-4xl mb-3">💳</div>
          <p className="text-gray-400 text-sm mb-4">Connect Plaid to see your finances</p>
          <button
            onClick={() => window.location.href = '/api/integrations/connect/plaid'}
            className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white text-sm rounded-lg transition-colors"
          >
            Connect Plaid
          </button>
        </div>
      )}

      {!loading && data?.connected && data.error && (
        <div className="text-red-400 text-sm p-3 bg-red-950/30 rounded-lg">
          Error: {data.error}
        </div>
      )}

      {!loading && data?.connected && !data.error && (
        <div className="space-y-4">
          {/* Net Worth */}
          <div className="p-4 bg-green-950/30 border border-green-900 rounded-lg">
            <div className="text-xs text-green-400 uppercase tracking-wide mb-1">Net Worth</div>
            <div className={`text-2xl font-bold ${data.netWorth >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              {formatCurrency(data.netWorth)}
            </div>
          </div>

          {/* Tab Navigation */}
          <div className="flex gap-1 bg-gray-800/50 rounded-lg p-1">
            {(['accounts', 'transactions', 'spending'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`flex-1 text-xs py-1.5 rounded-md font-medium transition-colors capitalize ${
                  activeTab === tab
                    ? 'bg-gray-700 text-gray-100'
                    : 'text-gray-500 hover:text-gray-300'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* Accounts Tab */}
          {activeTab === 'accounts' && (
            <div className="space-y-2">
              {data.accounts.length === 0 ? (
                <p className="text-gray-500 text-sm text-center py-4">No accounts found</p>
              ) : (
                data.accounts.map((account) => (
                  <div key={account.id} className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg">
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{ACCOUNT_ICONS[account.type] || '🏦'}</span>
                      <div>
                        <div className="text-sm text-gray-100">{account.name}</div>
                        <div className="text-xs text-gray-500 capitalize">{account.type}</div>
                      </div>
                    </div>
                    <div className={`text-sm font-medium ${account.type === 'credit' ? 'text-red-400' : 'text-gray-100'}`}>
                      {formatCurrency(account.balance, account.currency)}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Transactions Tab */}
          {activeTab === 'transactions' && (
            <div className="space-y-1.5">
              {data.transactions.length === 0 ? (
                <p className="text-gray-500 text-sm text-center py-4">No recent transactions</p>
              ) : (
                data.transactions.slice(0, 10).map((txn) => (
                  <div key={txn.id} className="flex items-center justify-between p-2.5 bg-gray-800/50 rounded-lg">
                    <div className="flex-1 min-w-0">
                      <div className="text-sm text-gray-100 truncate">{txn.description}</div>
                      <div className="text-xs text-gray-500">
                        {formatDate(txn.date)}
                        {txn.category && ` · ${txn.category}`}
                        {txn.pending && <span className="ml-1 text-yellow-600">· Pending</span>}
                      </div>
                    </div>
                    <div className={`text-sm font-medium ml-3 flex-shrink-0 ${txn.amount > 0 ? 'text-red-400' : 'text-green-400'}`}>
                      {txn.amount > 0 ? '-' : '+'}{formatCurrency(Math.abs(txn.amount), txn.currency)}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Spending Tab */}
          {activeTab === 'spending' && (
            <div className="space-y-3">
              {categorySpending.length === 0 ? (
                <p className="text-gray-500 text-sm text-center py-4">No spending data</p>
              ) : (
                categorySpending.map(({ category, total }) => (
                  <div key={category}>
                    <div className="flex justify-between text-xs text-gray-400 mb-1">
                      <span>{category}</span>
                      <span>{formatCurrency(total)}</span>
                    </div>
                    <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-green-600 rounded-full transition-all"
                        style={{ width: `${(total / maxSpending) * 100}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
