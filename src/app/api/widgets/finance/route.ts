import { NextResponse } from 'next/server'
import { getCached, setCache, isConnected } from '@/lib/db'
import type { Transaction, Account } from '@/lib/integrations/base'

interface FinanceData {
  transactions: Transaction[]
  accounts: Account[]
  netWorth: number
}

export async function GET() {
  if (!isConnected('plaid')) {
    return NextResponse.json({ transactions: [], accounts: [], netWorth: 0, connected: false })
  }

  // Check cache (1 hour TTL)
  const cacheKey = 'widget:finance'
  const cached = getCached<FinanceData>(cacheKey)
  if (cached) {
    return NextResponse.json({ ...cached, connected: true, cached: true })
  }

  try {
    const { plaidIntegration } = await import('@/lib/integrations/plaid')
    const [transactions, accounts] = await Promise.all([
      plaidIntegration.fetchTransactions!(),
      plaidIntegration.fetchAccounts!(),
    ])

    // Net worth = sum of all account balances
    // For credit accounts, balance is typically what you owe (negative net worth impact)
    const netWorth = accounts.reduce((sum, account) => {
      if (account.type === 'credit') {
        return sum - account.balance
      }
      return sum + account.balance
    }, 0)

    const data: FinanceData = { transactions, accounts, netWorth }
    setCache(cacheKey, data, 60 * 60)
    return NextResponse.json({ ...data, connected: true })
  } catch (err) {
    console.error('Finance widget error:', err)
    const message = err instanceof Error ? err.message : 'Failed to fetch finance data'
    return NextResponse.json(
      { error: message, transactions: [], accounts: [], netWorth: 0, connected: true },
      { status: 500 }
    )
  }
}
