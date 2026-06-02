import { NextResponse } from 'next/server'
import { getAllIntegrations } from '@/lib/integrations/registry'
import { isConnected } from '@/lib/db'

export async function GET() {
  const integrations = getAllIntegrations()

  const status = integrations.map((integration) => ({
    id: integration.id,
    name: integration.name,
    description: integration.description,
    icon: integration.icon,
    color: integration.color,
    authType: integration.authType,
    connected: isConnected(integration.id),
  }))

  return NextResponse.json(status)
}
