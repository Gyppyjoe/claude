import type { Integration } from './base'

const registry = new Map<string, Integration>()

export function registerIntegration(integration: Integration) {
  registry.set(integration.id, integration)
}

export function getIntegration(id: string): Integration | undefined {
  return registry.get(id)
}

export function getAllIntegrations(): Integration[] {
  return Array.from(registry.values())
}

// Register all integrations
import { googleIntegration } from './google'
import { todoistIntegration } from './todoist'
import { plaidIntegration } from './plaid'
import { stravaIntegration } from './strava'
import { garminIntegration } from './garmin'
import { marblismIntegration } from './marblism'

registerIntegration(googleIntegration)
registerIntegration(todoistIntegration)
registerIntegration(plaidIntegration)
registerIntegration(stravaIntegration)
registerIntegration(garminIntegration)
registerIntegration(marblismIntegration)
