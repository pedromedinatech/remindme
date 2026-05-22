import { useState } from 'react'
import { Check, Trash2, Pencil } from 'lucide-react'
import { useLocale } from '../LocaleContext'
import type { Locale } from '../i18n'
import type { Priority, Reminder } from '../types'
import { MAX_SNOOZES } from '../types'
import { DateTimeInput } from '../components/date-time-input'
import { sanitizeText, validateTitle, validateUrl, validateNote, validateDatetimeFuture } from '../lib/validation'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'

interface Props {
  reminder: Reminder
  onComplete: (id: string) => void
  onDelete: (id: string) => void
  onEdit: (id: string, changes: Partial<Reminder>) => void
  isLeaving?: boolean
  onLeaveEnd?: () => void
  showTriggerDate?: boolean
}

function formatTriggerLabel(reminder: Reminder, locale: Locale): string {
  const t = reminder.trigger
  switch (t.type) {
    case 'datetime': {
      const d = new Date(t.datetime)
      const pattern = locale === 'es' ? "EEE d 'de' MMMM - HH:mm" : 'EEE MMM d - HH:mm'
      return format(d, pattern, { locale: locale === 'es' ? es : undefined })
    }
    case 'on-browser-open':
      return locale === 'es' ? 'Al abrir el navegador' : 'On browser open'
    case 'recurring': {
      const days = locale === 'es' ? ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
      const label = locale === 'es' ? 'Recurrente' : 'Recurring'
      if (t.frequency === 'weekly' && t.dayOfWeek != null) return `${label} - ${days[t.dayOfWeek]} ${t.time}`
      if (t.frequency === 'daily') return `${label} - ${t.time}`
      if (t.frequency === 'monthly' && t.dayOfMonth != null) return `${label} - ${locale === 'es' ? 'día' : 'day'} ${t.dayOfMonth} ${t.time}`
      return `${label} - ${t.time}`
    }
    case 'on-domain-visit':
      return `${locale === 'es' ? 'Al visitar' : 'On visiting'} ${t.domain}`
    case 'on-new-tab':
      return locale === 'es' ? 'Al abrir nueva pestaña' : 'On new tab'
    case 'after-delay': {
      const hours = Math.round(t.delayMs / 3600000)
      if (hours < 1) return `${locale === 'es' ? 'En' : 'In'} ${Math.round(t.delayMs / 60000)} min`
      return `${locale === 'es' ? 'En' : 'In'} ${hours}h`
    }
  }
}

const PRIORITY_BORDER: Record<Priority, string> = {
  urgent: '#ffffff',
  normal: '#555555',
  low: '#333333',
}

function FaviconOrBell({ url, isDone }: { url?: string; isDone: boolean }) {
  if (url) {
    try {
      const domain = new URL(url).hostname
      return (
        <img
          src={`https://www.google.com/s2/favicons?domain=${domain}&sz=32`}
          width={14}
          height={14}
          className={`shrink-0 rounded-sm ${isDone ? 'opacity-30' : ''}`}
          alt=""
        />
      )
    } catch {
      // fall through to bell
    }
  }
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      className={`shrink-0 ${isDone ? 'text-[#333]' : 'text-[#555]'}`}
    >
      <path
        d="M7 1.5a4 4 0 0 1 4 4v2.5l1 1.5H2L3 8V5.5a4 4 0 0 1 4-4ZM5.5 11.5a1.5 1.5 0 0 0 3 0"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function datetimeLocalValue(ts: number): string {
  const d = new Date(ts)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function ReminderCard({ reminder, onComplete, onDelete, onEdit, isLeaving, onLeaveEnd, showTriggerDate }: Props) {
  const { t, locale } = useLocale()
  const isDone = reminder.status === 'done' || reminder.status === 'archived'

  const [isEditing, setIsEditing] = useState(false)
  const [editTitle, setEditTitle] = useState(reminder.title)
  const [editUrl, setEditUrl] = useState(reminder.url ?? '')
  const [editDatetime, setEditDatetime] = useState(
    reminder.trigger.type === 'datetime' ? datetimeLocalValue(reminder.trigger.datetime) : ''
  )
  const [editPriority, setEditPriority] = useState<Priority>(reminder.priority)
  const [editNote, setEditNote] = useState(reminder.note ?? '')
  const [editErrors, setEditErrors] = useState<Record<string, string>>({})

  function handleSave() {
    const newErrors: Record<string, string> = {}
    const titleErr = validateTitle(editTitle)
    if (titleErr) newErrors.title = titleErr
    const urlErr = validateUrl(editUrl)
    if (urlErr) newErrors.url = urlErr
    const noteErr = validateNote(editNote)
    if (noteErr) newErrors.note = noteErr
    if (reminder.trigger.type === 'datetime') {
      const dtErr = validateDatetimeFuture(editDatetime)
      if (dtErr) newErrors.datetime = dtErr
    }
    if (Object.keys(newErrors).length > 0) {
      setEditErrors(newErrors)
      return
    }
    setEditErrors({})

    const changes: Partial<Reminder> = {
      title: sanitizeText(editTitle),
      url: editUrl.trim() || undefined,
      note: editNote.trim() || undefined,
      priority: editPriority,
      maxSnoozes: MAX_SNOOZES[editPriority],
    }
    if (reminder.trigger.type === 'datetime' && editDatetime) {
      const dt = new Date(editDatetime).getTime()
      changes.trigger = { type: 'datetime', datetime: dt }
      changes.triggerAt = dt
    }
    onEdit(reminder.id, changes)
    setIsEditing(false)
  }

  function handleCancel() {
    setEditTitle(reminder.title)
    setEditUrl(reminder.url ?? '')
    setEditDatetime(
      reminder.trigger.type === 'datetime' ? datetimeLocalValue(reminder.trigger.datetime) : ''
    )
    setEditPriority(reminder.priority)
    setEditNote(reminder.note ?? '')
    setIsEditing(false)
  }

  const inputClass =
    'w-full bg-[#111] border border-[#2a2a2a] rounded-lg px-2.5 py-1.5 text-[12px] text-[#f5f5f5] placeholder:text-[#444] focus:outline-none focus:border-[#444] focus:bg-[#0a0a0a] transition-colors'

  const priorities: { value: Priority; label: string }[] = [
    { value: 'urgent', label: t('priorityUrgent') },
    { value: 'normal', label: t('priorityNormal') },
    { value: 'low', label: t('priorityLow') },
  ]

  if (isEditing) {
    return (
      <div className="flex flex-col gap-3 px-3 py-3 rounded-xl border border-[#2a2a2a] bg-[#1a1a1a]">
        <div className="flex flex-col gap-1">
          <input
            className={inputClass}
            value={editTitle}
            onChange={(e) => { setEditTitle(e.target.value); setEditErrors((p) => ({ ...p, title: '' })) }}
            placeholder={t('fieldTitle')}
            autoFocus
            maxLength={200}
          />
          {editErrors.title && <span className="text-[11px] text-red-400">{editErrors.title}</span>}
        </div>

        <div className="flex flex-col gap-1">
          <input
            className={inputClass}
            value={editUrl}
            onChange={(e) => { setEditUrl(e.target.value); setEditErrors((p) => ({ ...p, url: '' })) }}
            placeholder="https://..."
          />
          {editErrors.url && <span className="text-[11px] text-red-400">{editErrors.url}</span>}
        </div>

        {reminder.trigger.type === 'datetime' && (
          <div className="flex flex-col gap-1">
            <DateTimeInput
              value={editDatetime}
              onChange={(v) => { setEditDatetime(v); setEditErrors((p) => ({ ...p, datetime: '' })) }}
            />
            {editErrors.datetime && <span className="text-[11px] text-red-400">{editErrors.datetime}</span>}
          </div>
        )}

        <div className="flex gap-1.5">
          {priorities.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              onClick={() => setEditPriority(value)}
              className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] border transition-colors ${
                editPriority === value
                  ? 'bg-white text-[#0a0a0a] border-white'
                  : 'bg-[#1a1a1a] text-[#666] border-[#2a2a2a] hover:border-[#444]'
              }`}
            >
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: editPriority === value ? '#0a0a0a' : PRIORITY_BORDER[value] }}
              />
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-1">
          <textarea
            className={`${inputClass} resize-none`}
            value={editNote}
            onChange={(e) => { setEditNote(e.target.value); setEditErrors((p) => ({ ...p, note: '' })) }}
            rows={2}
            placeholder={t('fieldNote')}
            maxLength={1000}
          />
          {editErrors.note && <span className="text-[11px] text-red-400">{editErrors.note}</span>}
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 bg-white hover:bg-[#e5e5e5] text-[#0a0a0a] text-[12px] font-medium py-1.5 rounded-lg transition-colors"
          >
            {t('save')}
          </button>
          <button
            type="button"
            onClick={handleCancel}
            className="flex-1 bg-[#222] hover:bg-[#2a2a2a] text-[#888] text-[12px] font-medium py-1.5 rounded-lg transition-colors"
          >
            {t('cancel')}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div
      className={`select-none flex flex-col px-3 py-2.5 rounded-xl border border-[#2a2a2a] transition-colors ${
        isDone ? 'bg-[#111]' : 'bg-[#1a1a1a] hover:bg-[#222]'
      } ${isLeaving ? 'card-leaving' : ''}`}
      style={{ borderLeftColor: isDone ? '#1f1f1f' : PRIORITY_BORDER[reminder.priority], borderLeftWidth: 2 }}
      onAnimationEnd={isLeaving ? onLeaveEnd : undefined}
    >
      {/* Row 1: favicon · title · actions */}
      <div className="flex items-center gap-2">
        <FaviconOrBell url={reminder.url} isDone={isDone} />

        {reminder.url && !isDone ? (
          <button
            onClick={() => chrome.tabs.create({ url: reminder.url! })}
            className="text-[13px] font-medium text-[#f5f5f5] truncate flex-1 min-w-0 text-left hover:underline"
          >
            {reminder.title}
          </button>
        ) : (
          <span
            className={`text-[13px] flex-1 min-w-0 truncate ${
              isDone ? 'line-through text-[#444]' : 'font-medium text-[#f5f5f5]'
            }`}
          >
            {reminder.title}
          </span>
        )}

        {!isDone && (
          <div className="flex gap-0 shrink-0">
            <button
              onClick={() => onComplete(reminder.id)}
              className="text-[#444] hover:text-green-500 transition-colors p-1 rounded-lg"
              title={t('done')}
            >
              <Check size={12} strokeWidth={1.8} />
            </button>
            <button
              onClick={() => setIsEditing(true)}
              className="text-[#444] hover:text-blue-400 transition-colors p-1 rounded-lg"
            >
              <Pencil size={12} strokeWidth={1.8} />
            </button>
            <button
              onClick={() => onDelete(reminder.id)}
              className="text-[#444] hover:text-red-400 transition-colors p-1 rounded-lg"
              title={t('delete')}
            >
              <Trash2 size={12} strokeWidth={1.8} />
            </button>
          </div>
        )}
      </div>

      {/* Row 2: trigger date (only in "Todo" view) */}
      {showTriggerDate ? (
        <p className={`text-[11px] truncate pl-5 mt-0.5 leading-snug ${
          reminder.trigger.type === 'datetime' && reminder.triggerAt && reminder.triggerAt < Date.now() && reminder.status === 'pending'
            ? 'text-[#ef4444]'
            : 'text-[#666]'
        }`}>
          {formatTriggerLabel(reminder, locale)}
        </p>
      ) : null}

      {/* Row 3: note */}
      {reminder.note && reminder.note.trim().length > 0 && (
        <p className="text-[11px] text-[#555] truncate pl-5 mt-0.5 leading-snug">
          {reminder.note}
        </p>
      )}
    </div>
  )
}
