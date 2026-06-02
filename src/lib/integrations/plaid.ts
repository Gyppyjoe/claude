import type { Integration, TokenSet, Transaction, Account } from './base'

function getPlaidBaseUrl(): string {
  return process.env.PLAID_ENV === 'sandbox'
    ? 'https://sandbox.plaid.com'
    : 'https://production.plaid.com'
}

export const plaidIntegration: Integration = {
  id: 'plaid',
  name: 'Plaid',
  description: 'Bank accounts & transactions',
  icon: '💳',
  color: 'green',
  authType: 'oauth2',

  getAuthUrl(state: string): string {
    return `/api/integrations/plaid-link?state=${state}`
  },

  async handleCallback(publicToken: string): Promise<TokenSet> {
    const baseUrl = getPlaidBaseUrl()
    const res = await fetch(`${baseUrl}/item/public_token/exchange`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: process.env.PLAID_CLIENT_ID,
        secret: process.env.PLAID_SECRET,
        public_token: publicToken,
      }),
    })
    const data = await res.json()
    if (data.error_code) throw new Error(data.error_message || data.error_code)
    return { access_token: data.access_token }
  },

  async refreshTokens(token: string): Promise<TokenSet> {
    // Plaid tokens don't expire
    return { access_token: token }
  },

  async fetchTransactions(): Promise<Transaction[]> {
    const { getIntegrationTokens } = await import('../db')
    const tokens = getIntegrationTokens('plaid')
    if (!tokens) return []

    const baseUrl = getPlaidBaseUrl()
    const endDate = new Date().toISOString().split('T')[0]
    const startDate = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString().split('T')[0]

    const res = await fetch(`${baseUrl}/transactions/get`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: process.env.PLAID_CLIENT_ID,
        secret: process.env.PLAID_SECRET,
        access_token: tokens.access_token,
        start_date: startDate,
        end_date: endDate,
        options: { count: 50 },
      }),
    })
    const data = await res.json()
    if (data.error_code) throw new Error(data.error_message || data.error_code)

    return (data.transactions || []).map((t: Record<string, unknown>) => ({
      id: t.transaction_id as string,
      amount: t.amount as number,
      currency: (t.iso_currency_code as string) || 'USD',
      date: t.date as string,
      description: t.name as string,
      category: ((t.category as string[]) || [])[0] || undefined,
      accountId: t.account_id as string,
      pending: t.pending as boolean,
    }))
  },

  async fetchAccounts(): Promise<Account[]> {
    const { getIntegrationTokens } = await import('../db')
    const tokens = getIntegrationTokens('plaid')
    if (!tokens) return []

    const baseUrl = getPlaidBaseUrl()
    const res = await fetch(`${baseUrl}/accounts/get`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: process.env.PLAID_CLIENT_ID,
        secret: process.env.PLAID_SECRET,
        access_token: tokens.access_token,
      }),
    })
    const data = await res.json()
    if (data.error_code) throw new Error(data.error_message || data.error_code)

    return (data.accounts || []).map((a: Record<string, unknown>) => {
      const balances = a.balances as Record<string, unknown>
      return {
        id: a.account_id as string,
        name: a.name as string,
        type: a.type as string,
        balance: (balances?.current as number) || 0,
        currency: (balances?.iso_currency_code as string) || 'USD',
      }
    })
  },
}
