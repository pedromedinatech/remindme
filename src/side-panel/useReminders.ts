import { useCallback, useEffect, useState } from 'react'
import { getReminders, saveReminder, deleteReminder } from '../storage'
import type { Message, Reminder } from '../types'

export function useReminders() {
  const [reminders, setReminders] = useState<Reminder[]>([])

  const refresh = useCallback(async () => {
    setReminders(await getReminders())
  }, [])

  useEffect(() => {
    refresh()
    const handler = () => refresh()
    chrome.storage.onChanged.addListener(handler)
    return () => chrome.storage.onChanged.removeListener(handler)
  }, [refresh])

  const add = useCallback(async (reminder: Reminder) => {
    await saveReminder(reminder)
    chrome.runtime.sendMessage({ type: 'SCHEDULE_REMINDER', reminder } satisfies Message)
  }, [])

  const complete = useCallback(async (id: string) => {
    const all = await getReminders()
    const r = all.find((r) => r.id === id)
    if (!r) return
    const updated: Reminder = { ...r, status: 'done', completedAt: Date.now(), updatedAt: Date.now() }
    await saveReminder(updated)
    chrome.runtime.sendMessage({ type: 'UPDATE_BADGE' } satisfies Message)
    setReminders((prev) => prev.map((x) => (x.id === id ? updated : x)))
  }, [])

  const remove = useCallback(async (id: string) => {
    await deleteReminder(id)
    chrome.runtime.sendMessage({ type: 'CANCEL_REMINDER', id } satisfies Message)
    setReminders((prev) => prev.filter((r) => r.id !== id))
  }, [])

  const edit = useCallback(async (id: string, changes: Partial<Reminder>) => {
    const all = await getReminders()
    const existing = all.find((r) => r.id === id)
    if (!existing) return
    const updated: Reminder = { ...existing, ...changes, updatedAt: Date.now() }
    await saveReminder(updated)
    if (changes.trigger) {
      chrome.runtime.sendMessage({ type: 'CANCEL_REMINDER', id } satisfies Message)
      chrome.runtime.sendMessage({ type: 'SCHEDULE_REMINDER', reminder: updated } satisfies Message)
    }
    chrome.runtime.sendMessage({ type: 'UPDATE_BADGE' } satisfies Message)
    setReminders((prev) => prev.map((r) => (r.id === id ? updated : r)))
  }, [])

  return { reminders, refresh, add, complete, remove, edit }
}
