export type TriggerConfig =
  | { type: 'datetime'; datetime: number }
  | { type: 'on-browser-open' }
  | { type: 'on-new-tab' }
  | { type: 'after-delay'; delayMs: number }
  | {
      type: 'recurring'
      frequency: 'daily' | 'weekly' | 'monthly'
      time: string        // "HH:MM" local time
      dayOfWeek?: number  // 0=Sun … 6=Sat (weekly only)
      dayOfMonth?: number // 1–31 (monthly only)
    }
  | { type: 'on-domain-visit'; domain: string }

export type Priority = 'urgent' | 'normal' | 'low'
export type Status = 'pending' | 'snoozed' | 'done' | 'archived'

export interface Reminder {
  id: string
  title: string
  url?: string
  note?: string
  videoTimestamp?: number

  trigger: TriggerConfig

  priority: Priority
  tags: string[]

  status: Status
  snoozeCount: number
  maxSnoozes: number

  createdAt: number
  updatedAt: number
  triggerAt?: number
  completedAt?: number
}

export const MAX_SNOOZES: Record<Priority, number> = {
  urgent: 3,
  normal: 5,
  low: 7,
}

export type Message =
  | { type: 'SCHEDULE_REMINDER'; reminder: Reminder }
  | { type: 'CANCEL_REMINDER'; id: string }
  | { type: 'UPDATE_BADGE' }
  | { type: 'OPEN_SIDE_PANEL' }
  | { type: 'DOMAIN_VISIT'; domain: string }
