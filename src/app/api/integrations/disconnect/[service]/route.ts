import { NextRequest, NextResponse } from 'next/server'
import { disconnectIntegration } from '@/lib/db'
import { getIntegration } from '@/lib/integrations/registry'

export async function POST(
  _req: NextRequest,
  { params }: { params: { service: string } }
) {
  const { service } = params

  const integration = getIntegration(service)
  if (!integration) {
    return NextResponse.json({ error: 'Integration not found' }, { status: 404 })
  }

  disconnectIntegration(service)

  return NextResponse.json({ success: true, message: `Disconnected ${integration.name}` })
}
