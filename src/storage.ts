import type { Reminder } from './types'

const KEY = 'reminders'

export async function getReminders(): Promise<Reminder[]> {
  const result = await chrome.storage.local.get(KEY)
  return (result[KEY] as Reminder[]) ?? []
}

export async function saveReminder(reminder: Reminder): Promise<void> {
  const reminders = await getReminders()
  const idx = reminders.findIndex((r) => r.id === reminder.id)
  if (idx >= 0) {
    reminders[idx] = reminder
  } else {
    reminders.push(reminder)
  }
  await chrome.storage.local.set({ [KEY]: reminders })
}

export async function deleteReminder(id: string): Promise<void> {
  const reminders = await getReminders()
  await chrome.storage.local.set({ [KEY]: reminders.filter((r) => r.id !== id) })
}

export async function getReminder(id: string): Promise<Reminder | undefined> {
  const reminders = await getReminders()
  return reminders.find((r) => r.id === id)
}

export async function getPendingCount(): Promise<number> {
  const reminders = await getReminders()
  return reminders.filter((r) => r.status === 'pending' || r.status === 'snoozed').length
}
