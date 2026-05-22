import { getReminder, getReminders, getPendingCount, saveReminder } from '../storage'
import type { Message, Reminder } from '../types'

const SNOOZE_MS = 10 * 60 * 1000 // 10 minutes

// ── Badge ──────────────────────────────────────────────────────────────────

async function updateBadge() {
  const count = await getPendingCount()
  const text = count > 0 ? String(count) : ''
  chrome.action.setBadgeText({ text })
  chrome.action.setBadgeBackgroundColor({ color: '#ef4444' })
}

// ── Notifications ──────────────────────────────────────────────────────────

function showReminderNotification(reminder: Reminder) {
  const isRecurring = reminder.trigger.type === 'recurring'

  const buttons: chrome.notifications.ButtonOptions[] = isRecurring
    ? [{ title: 'Abrir enlace' }]
    : reminder.snoozeCount >= reminder.maxSnoozes
      ? [{ title: 'Abrir enlace' }, { title: 'Marcar como hecho' }]
      : [{ title: 'Abrir enlace' }, { title: 'Snooze 10 min' }]

  chrome.notifications.create(reminder.id, {
    type: 'basic',
    iconUrl: chrome.runtime.getURL('icons/icon128.png'),
    title: reminder.title,
    message: reminder.note ?? reminder.url ?? 'Recordatorio pendiente',
    buttons,
    requireInteraction: true,
  })
}

// ── Recurring: next timestamp ──────────────────────────────────────────────

function nextRecurringTimestamp(
  trigger: Extract<Reminder['trigger'], { type: 'recurring' }>,
  from: number
): number {
  const [hStr, mStr] = trigger.time.split(':')
  const h = parseInt(hStr, 10)
  const m = parseInt(mStr, 10)

  const candidate = new Date(from)

  if (trigger.frequency === 'daily') {
    candidate.setHours(h, m, 0, 0)
    if (candidate.getTime() <= from + 60_000) {
      candidate.setDate(candidate.getDate() + 1)
      candidate.setHours(h, m, 0, 0)
    }
    return candidate.getTime()
  }

  if (trigger.frequency === 'weekly') {
    const targetDay = trigger.dayOfWeek ?? 1
    candidate.setHours(h, m, 0, 0)
    // Advance until we hit the right weekday, skipping if already past today's time
    let attempts = 0
    while (candidate.getDay() !== targetDay || candidate.getTime() <= from + 60_000) {
      candidate.setDate(candidate.getDate() + 1)
      candidate.setHours(h, m, 0, 0)
      if (++attempts > 14) break // safety
    }
    return candidate.getTime()
  }

  // monthly
  const targetDay = trigger.dayOfMonth ?? 1
  candidate.setDate(targetDay)
  candidate.setHours(h, m, 0, 0)
  if (candidate.getTime() <= from + 60_000) {
    candidate.setMonth(candidate.getMonth() + 1)
    candidate.setDate(targetDay)
    candidate.setHours(h, m, 0, 0)
  }
  return candidate.getTime()
}

// ── Scheduling ─────────────────────────────────────────────────────────────

async function scheduleReminder(reminder: Reminder) {
  if (reminder.trigger.type === 'datetime') {
    const when = reminder.trigger.datetime
    chrome.alarms.create(reminder.id, { when: when > Date.now() ? when : Date.now() + 1000 })
    return
  }

  if (reminder.trigger.type === 'recurring') {
    const when = nextRecurringTimestamp(reminder.trigger, Date.now())
    reminder.triggerAt = when
    reminder.updatedAt = Date.now()
    await saveReminder(reminder)
    chrome.alarms.create(reminder.id, { when })
  }
  // on-browser-open handled in onStartup — no alarm needed
}

function cancelAlarm(id: string) {
  chrome.alarms.clear(id)
}

// ── Alarm handler ──────────────────────────────────────────────────────────

chrome.alarms.onAlarm.addListener(async (alarm) => {
  const reminder = await getReminder(alarm.name)
  if (!reminder) return
  if (reminder.status !== 'pending' && reminder.status !== 'snoozed') return

  if (reminder.trigger.type === 'recurring') {
    // Show notification but keep pending — reschedule next occurrence
    showReminderNotification(reminder)
    const when = nextRecurringTimestamp(reminder.trigger, Date.now())
    reminder.triggerAt = when
    reminder.updatedAt = Date.now()
    await saveReminder(reminder)
    chrome.alarms.create(reminder.id, { when })
    return
  }

  showReminderNotification(reminder)
})

// ── Notification button clicks ─────────────────────────────────────────────

chrome.notifications.onButtonClicked.addListener(async (notifId, buttonIndex) => {
  const reminder = await getReminder(notifId)
  if (!reminder) return

  chrome.notifications.clear(notifId)

  if (reminder.trigger.type === 'recurring') {
    // Only button is "Abrir enlace" — open URL, reminder stays active
    if (buttonIndex === 0 && reminder.url) {
      chrome.tabs.create({ url: reminder.url })
    }
    return
  }

  const exhausted = reminder.snoozeCount >= reminder.maxSnoozes

  if (buttonIndex === 0 && reminder.url) {
    chrome.tabs.create({ url: reminder.url })
    reminder.status = 'done'
    reminder.completedAt = Date.now()
    reminder.updatedAt = Date.now()
    cancelAlarm(reminder.id)
  } else if (buttonIndex === 1 && !exhausted) {
    reminder.snoozeCount += 1
    reminder.status = 'snoozed'
    reminder.triggerAt = Date.now() + SNOOZE_MS
    reminder.updatedAt = Date.now()
    chrome.alarms.create(reminder.id, { when: reminder.triggerAt })
  } else {
    reminder.status = 'done'
    reminder.completedAt = Date.now()
    reminder.updatedAt = Date.now()
    cancelAlarm(reminder.id)
  }

  await saveReminder(reminder)
  await updateBadge()
})

// onClosed: mark done only for non-recurring reminders
chrome.notifications.onClosed.addListener(async (notifId, byUser) => {
  if (!byUser) return
  const reminder = await getReminder(notifId)
  if (!reminder) return
  if (reminder.status === 'done' || reminder.status === 'archived') return
  if (reminder.trigger.type === 'recurring') return // recurring never done via close

  reminder.status = 'done'
  reminder.completedAt = Date.now()
  reminder.updatedAt = Date.now()
  await saveReminder(reminder)
  await updateBadge()
})

// ── on-browser-open trigger ────────────────────────────────────────────────

async function checkBrowserOpenReminders() {
  const reminders = await getReminders()
  const targets = reminders.filter(
    (r) => r.trigger.type === 'on-browser-open' && r.status === 'pending'
  )
  for (const r of targets) {
    showReminderNotification(r)
  }
}

// Reschedule all recurring reminders on startup (Chrome Alarms don't persist across browser restarts)
async function rescheduleRecurring() {
  const reminders = await getReminders()
  const recurring = reminders.filter(
    (r) => r.trigger.type === 'recurring' && r.status === 'pending'
  )
  for (const r of recurring) {
    await scheduleReminder(r)
  }
}

chrome.runtime.onStartup.addListener(() => {
  checkBrowserOpenReminders()
  rescheduleRecurring()
  updateBadge()
})

chrome.runtime.onInstalled.addListener(() => {
  updateBadge()
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true })
})

// ── Keyboard shortcut: Ctrl+Shift+S → open side panel in create mode ──────

chrome.commands.onCommand.addListener((command, tab) => {
  if (command === 'open-reminder-form' && tab?.windowId != null) {
    // Signal the side panel to open the create form
    chrome.storage.local.set({ openToCreate: Date.now() })
    chrome.sidePanel.open({ windowId: tab.windowId })
  }
})

// ── Message handler (from Side Panel) ─────────────────────────────────────

chrome.runtime.onMessage.addListener((message: Message, _sender, sendResponse) => {
  if (message.type === 'SCHEDULE_REMINDER') {
    scheduleReminder(message.reminder)
    updateBadge()
    sendResponse({ ok: true })
  } else if (message.type === 'CANCEL_REMINDER') {
    cancelAlarm(message.id)
    updateBadge()
    sendResponse({ ok: true })
  } else if (message.type === 'UPDATE_BADGE') {
    updateBadge()
    sendResponse({ ok: true })
  } else if (message.type === 'OPEN_SIDE_PANEL') {
    if (_sender.tab?.windowId != null) {
      chrome.sidePanel.open({ windowId: _sender.tab.windowId })
    }
    sendResponse({ ok: true })
  } else if (message.type === 'DOMAIN_VISIT') {
    handleDomainVisit(message.domain)
    sendResponse({ ok: true })
  }
  return true
})

async function handleDomainVisit(domain: string) {
  const reminders = await getReminders()
  const matches = reminders.filter(
    (r) =>
      r.status === 'pending' &&
      r.trigger.type === 'on-domain-visit' &&
      (r.trigger as Extract<typeof r.trigger, { type: 'on-domain-visit' }>).domain === domain
  )
  for (const r of matches) {
    showReminderNotification(r)
  }
}
