import { NextRequest, NextResponse } from 'next/server'
import { saveHealthMetrics } from '@/lib/db'
import type { HealthMetrics } from '@/lib/integrations/base'

// Garmin Health API sends a verification challenge on initial setup.
// It also pushes health summaries here whenever a user's device syncs.
// Register this URL in your Garmin Health API developer dashboard.

export async function GET(req: NextRequest) {
  const challenge = req.nextUrl.searchParams.get('challenge')
  if (challenge) {
    // Garmin webhook verification handshake
    return NextResponse.json({ challenge })
  }
  return NextResponse.json({ status: 'ok' })
}

export async function POST(req: NextRequest) {
  // Optional: verify Garmin's HMAC signature header
  const verificationToken = process.env.GARMIN_WEBHOOK_VERIFICATION_TOKEN
  if (verificationToken) {
    const signature = req.headers.get('x-garmin-signature')
    if (signature !== verificationToken) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
    }
  }

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  // Garmin sends different summary types as separate keys in one payload
  processActivitySummaries(body)
  processDailySummaries(body)
  processSleepSummaries(body)
  processHeartRateSummaries(body)
  processStressDetails(body)
  processBodyComposition(body)

  return NextResponse.json({ received: true })
}

function toDate(epochSeconds: number): string {
  return new Date(epochSeconds * 1000).toISOString().split('T')[0]
}

function processActivitySummaries(body: Record<string, unknown>) {
  const summaries = body.activitySummaries as Record<string, unknown>[] | undefined
  if (!Array.isArray(summaries)) return

  for (const s of summaries) {
    const summary = s.summary as Record<string, unknown> | undefined
    if (!summary) continue
    const date = summary.startTimeLocal
      ? String(summary.startTimeLocal).split('T')[0]
      : toDate(summary.startTimeInSeconds as number)

    saveHealthMetrics({
      date,
      calories: summary.activeKilocalories as number | undefined,
      activeMinutes: summary.durationInSeconds
        ? Math.round((summary.durationInSeconds as number) / 60)
        : undefined,
    })
  }
}

function processDailySummaries(body: Record<string, unknown>) {
  const summaries = body.dailies as Record<string, unknown>[] | undefined
  if (!Array.isArray(summaries)) return

  for (const s of summaries) {
    const summary = s.summary as Record<string, unknown> | undefined
    if (!summary) continue
    const date = toDate(summary.startTimeInSeconds as number)

    saveHealthMetrics({
      date,
      steps: summary.steps as number | undefined,
      calories: summary.activeKilocalories as number | undefined,
      activeMinutes: summary.moderateIntensityMinutes != null
        ? ((summary.moderateIntensityMinutes as number) + ((summary.vigorousIntensityMinutes as number) || 0))
        : undefined,
      stress: summary.averageStressLevel as number | undefined,
      bodyBattery: summary.highestBodyBattery as number | undefined,
    })
  }
}

function processSleepSummaries(body: Record<string, unknown>) {
  const summaries = body.sleeps as Record<string, unknown>[] | undefined
  if (!Array.isArray(summaries)) return

  for (const s of summaries) {
    const summary = s.summary as Record<string, unknown> | undefined
    if (!summary) continue
    const date = toDate(summary.startTimeInSeconds as number)

    saveHealthMetrics({
      date,
      sleep: {
        durationSeconds: (summary.durationInSeconds as number) || 0,
        score: summary.sleepScoreFeedback as number | undefined,
        deepSeconds: summary.deepSleepDurationInSeconds as number | undefined,
        lightSeconds: summary.lightSleepDurationInSeconds as number | undefined,
        remSeconds: summary.remSleepInSeconds as number | undefined,
      },
    })
  }
}

function processHeartRateSummaries(body: Record<string, unknown>) {
  const summaries = body.pulseOx as Record<string, unknown>[] | undefined
  if (!Array.isArray(summaries)) return

  for (const s of summaries) {
    const summary = s.summary as Record<string, unknown> | undefined
    if (!summary) continue
    const date = toDate(summary.startTimeInSeconds as number)

    saveHealthMetrics({
      date,
      heartRate: {
        resting: summary.restingHeartRateInBeatsPerMinute as number | undefined,
        avg: summary.averageHeartRateInBeatsPerMinute as number | undefined,
        max: summary.maxHeartRateInBeatsPerMinute as number | undefined,
      },
      spo2: summary.averageSpO2 as number | undefined,
      hrv: summary.lastNightAvg as number | undefined,
    })
  }
}

function processStressDetails(body: Record<string, unknown>) {
  const summaries = body.stressDetails as Record<string, unknown>[] | undefined
  if (!Array.isArray(summaries)) return

  for (const s of summaries) {
    const summary = s.summary as Record<string, unknown> | undefined
    if (!summary) continue
    const date = toDate(summary.startTimeInSeconds as number)

    saveHealthMetrics({
      date,
      stress: summary.averageStressLevel as number | undefined,
      bodyBattery: summary.highestBodyBatteryLevel as number | undefined,
    })
  }
}

function processBodyComposition(body: Record<string, unknown>) {
  const summaries = body.bodyComps as Record<string, unknown>[] | undefined
  if (!Array.isArray(summaries)) return
  // Body composition data (weight, BMI, etc.) stored via metadata if needed in the future
}
