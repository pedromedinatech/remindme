import * as chrono from 'chrono-node'
import type { TriggerConfig } from '../types'

// Synchronous NL → TriggerConfig using chrono-node (no API key required)
export function parseNaturalDate(
  input: string,
  now: Date,
  locale: 'es' | 'en',
): { trigger: TriggerConfig; triggerAt: number } | null {
  const parser = locale === 'es' ? chrono.es : chrono.en
  const parsed = parser.parseDate(input.trim(), now, { forwardDate: true })
  if (!parsed) return null
  const ms = parsed.getTime()
  return {
    trigger: { type: 'datetime', datetime: ms },
    triggerAt: ms,
  }
}
