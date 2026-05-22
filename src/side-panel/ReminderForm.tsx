import { useEffect, useState } from 'react'
import { useLocale } from '../LocaleContext'
import type { Priority, Reminder, TriggerConfig } from '../types'
import { MAX_SNOOZES } from '../types'
import { DateTimeInput } from '../components/date-time-input'
import { sanitizeText, validateTitle, validateUrl, validateNote, validateDatetimeFuture } from '../lib/validation'
import { parseNaturalDate } from '../lib/nldate'

interface Props {
  onSave: (reminder: Reminder) => void
  onCancel: () => void
}

type TriggerType = 'datetime' | 'on-browser-open' | 'recurring' | 'on-domain-visit'
type Frequency = 'daily' | 'weekly' | 'monthly'

export function ReminderForm({ onSave, onCancel }: Props) {
  const { t, locale } = useLocale()
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [note, setNote] = useState('')
  const [triggerType, setTriggerType] = useState<TriggerType>('datetime')
  const [datetime, setDatetime] = useState('')
  const [priority, setPriority] = useState<Priority>('normal')
  const [tags] = useState<string[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})

  // Domain-visit state
  const [domain, setDomain] = useState('')

  // Recurring-specific state
  const [frequency, setFrequency] = useState<Frequency>('weekly')
  const [recurringTime, setRecurringTime] = useState('09:00')
  const [dayOfWeek, setDayOfWeek] = useState(1) // Monday
  const [dayOfMonth, setDayOfMonth] = useState(1)

  // NL date input state
  const [nlInput, setNlInput] = useState('')
  const [nlError, setNlError] = useState('')
  const [nlSuccess, setNlSuccess] = useState(false)

  useEffect(() => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs: chrome.tabs.Tab[]) => {
      const tab = tabs[0]
      if (tab) {
        setTitle(tab.title ?? '')
        setUrl(tab.url ?? '')
      }
    })
  }, [])

  function buildTrigger(): TriggerConfig {
    if (triggerType === 'datetime') {
      return { type: 'datetime', datetime: new Date(datetime).getTime() }
    }
    if (triggerType === 'recurring') {
      return {
        type: 'recurring',
        frequency,
        time: recurringTime,
        ...(frequency === 'weekly' ? { dayOfWeek } : {}),
        ...(frequency === 'monthly' ? { dayOfMonth } : {}),
      }
    }
    if (triggerType === 'on-domain-visit') {
      return { type: 'on-domain-visit', domain: domain.trim().replace(/^https?:\/\//, '').split('/')[0] }
    }
    return { type: 'on-browser-open' }
  }

  // Apply a parsed TriggerConfig back into form state
  function applyTrigger(trigger: TriggerConfig, triggerAt?: number) {
    if (trigger.type === 'datetime') {
      setTriggerType('datetime')
      // Format triggerAt as local datetime-local value (YYYY-MM-DDTHH:mm)
      const d = new Date(triggerAt ?? trigger.datetime)
      const pad = (n: number) => String(n).padStart(2, '0')
      const formatted = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
      setDatetime(formatted)
    } else if (trigger.type === 'after-delay') {
      // Treat as datetime using triggerAt
      setTriggerType('datetime')
      if (triggerAt) {
        const d = new Date(triggerAt)
        const pad = (n: number) => String(n).padStart(2, '0')
        const formatted = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
        setDatetime(formatted)
      }
    } else if (trigger.type === 'recurring') {
      setTriggerType('recurring')
      setFrequency(trigger.frequency)
      setRecurringTime(trigger.time)
      if (trigger.frequency === 'weekly' && trigger.dayOfWeek !== undefined) setDayOfWeek(trigger.dayOfWeek)
      if (trigger.frequency === 'monthly' && trigger.dayOfMonth !== undefined) setDayOfMonth(trigger.dayOfMonth)
    } else if (trigger.type === 'on-browser-open') {
      setTriggerType('on-browser-open')
    }
  }

  function handleNlParse() {
    if (!nlInput.trim()) return
    setNlError('')
    setNlSuccess(false)
    const result = parseNaturalDate(nlInput.trim(), new Date(), locale)
    if (!result) {
      setNlError(t('nlParseError'))
      return
    }
    applyTrigger(result.trigger, result.triggerAt)
    setErrors((p) => ({ ...p, datetime: '' }))
    setNlSuccess(true)
    setTimeout(() => setNlSuccess(false), 2000)
  }

function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    const newErrors: Record<string, string> = {}
    const titleErr = validateTitle(title)
    if (titleErr) newErrors.title = titleErr
    const urlErr = validateUrl(url)
    if (urlErr) newErrors.url = urlErr
    const noteErr = validateNote(note)
    if (noteErr) newErrors.note = noteErr
    if (triggerType === 'datetime') {
      const dtErr = validateDatetimeFuture(datetime)
      if (dtErr) newErrors.datetime = dtErr
    }
    if (triggerType === 'on-domain-visit' && !domain.trim()) {
      newErrors.datetime = t('placeholderDomain')
    }
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors)
      return
    }
    setErrors({})

    const trigger = buildTrigger()
    const now = Date.now()
    const reminder: Reminder = {
      id: crypto.randomUUID(),
      title: sanitizeText(title),
      url: url.trim() || undefined,
      note: note.trim() || undefined,
      trigger,
      priority,
      tags,
      status: 'pending',
      snoozeCount: 0,
      maxSnoozes: MAX_SNOOZES[priority],
      createdAt: now,
      updatedAt: now,
      triggerAt: trigger.type === 'datetime' ? trigger.datetime : undefined,
    }
    onSave(reminder)
  }

  const inputClass =
    'w-full bg-[#111] border border-[#2a2a2a] rounded-lg px-3 py-2 text-[13px] text-[#f5f5f5] placeholder:text-[#444] focus:outline-none focus:border-[#444] focus:bg-[#0a0a0a] transition-colors'

  const toggleClass = (active: boolean) =>
    `py-2 rounded-lg text-[12px] border transition-colors ${
      active
        ? 'bg-white text-[#0a0a0a] border-white'
        : 'bg-[#111] text-[#666] border-[#2a2a2a] hover:border-[#444]'
    }`

  const priorities: { value: Priority; label: string }[] = [
    { value: 'urgent', label: t('priorityUrgent') },
    { value: 'normal', label: t('priorityNormal') },
    { value: 'low', label: t('priorityLow') },
  ]

  const priorityBorder: Record<Priority, string> = {
    urgent: '#ffffff',
    normal: '#555555',
    low: '#333333',
  }

  const weekDayLabels = t('weekDays').split(',')

  return (
    <div className="flex flex-col h-screen bg-[#0a0a0a]">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-[#1f1f1f]">
        <button
          type="button"
          onClick={onCancel}
          className="text-[#555] hover:text-[#f5f5f5] transition-colors p-1 -ml-1 rounded-lg hover:bg-[#1f1f1f]"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M10 12L6 8l4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>
        <span className="text-[13px] font-medium text-[#f5f5f5]">{t('newReminder')}</span>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto flex flex-col gap-5 p-4">

        <Field label={t('fieldTitle')} error={errors.title}>
          <input
            className={inputClass}
            value={title}
            onChange={(e) => { setTitle(e.target.value); setErrors((p) => ({ ...p, title: '' })) }}
            placeholder={t('placeholderTitle')}
            autoFocus
            maxLength={200}
          />
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1">
              {tags.map((tag) => (
                <span key={tag} className="text-[10px] px-1.5 py-0.5 rounded bg-[#1f1f1f] text-[#666] border border-[#2a2a2a]">
                  {tag}
                </span>
              ))}
            </div>
          )}
        </Field>

        <Field label={t('fieldUrl')} error={errors.url}>
          <input
            className={inputClass}
            value={url}
            onChange={(e) => { setUrl(e.target.value); setErrors((p) => ({ ...p, url: '' })) }}
            placeholder="https://..."
          />
        </Field>

        {/* When — NL input + manual trigger selector */}
        <Field label={t('fieldWhen')} error={errors.datetime}>
          {/* Natural language input */}
          <div className="relative flex gap-2">
            <div className="relative flex-1">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#444] pointer-events-none">
                <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
                  <path d="M6.5 1 7.5 5l4 .5-4 .5L6.5 10l-1-4L1.5 5.5l4-.5L6.5 1Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round"/>
                </svg>
              </span>
              <input
                className={`${inputClass} pl-8 pr-2`}
                placeholder={t('nlPlaceholder')}
                value={nlInput}
                onChange={(e) => { setNlInput(e.target.value); setNlError('') }}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleNlParse() } }}
              />
            </div>
            <button
              type="button"
              onClick={handleNlParse}
              disabled={!nlInput.trim()}
              className="shrink-0 px-2.5 rounded-lg bg-[#1f1f1f] border border-[#2a2a2a] text-[#888] hover:text-[#f5f5f5] hover:border-[#444] transition-colors text-[11px] disabled:opacity-40"
            >
              {nlSuccess ? <span className="text-green-400">✓</span> : '→'}
            </button>
          </div>
          {nlError && <span className="text-[11px] text-red-400">{nlError}</span>}

          {/* Manual trigger type selector */}
          <div className="flex gap-1 mt-1">
            {(
              [
                { type: 'datetime', label: 'Date & time' },
                { type: 'on-browser-open', label: 'Browser' },
                { type: 'recurring', label: 'Recurring' },
                { type: 'on-domain-visit', label: 'Domain' },
              ] as { type: TriggerType; label: string }[]
            ).map(({ type, label }) => (
              <button
                key={type}
                type="button"
                onClick={() => setTriggerType(type)}
                className={`flex-1 py-1.5 rounded-lg text-[11px] border transition-colors ${
                  triggerType === type
                    ? 'bg-white text-[#0a0a0a] border-white'
                    : 'bg-[#111] text-[#666] border-[#2a2a2a] hover:border-[#444]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </Field>

        {triggerType === 'datetime' && (
          <Field label={t('fieldDatetime')} error={errors.datetime}>
            <DateTimeInput
              value={datetime}
              onChange={(v) => { setDatetime(v); setErrors((p) => ({ ...p, datetime: '' })) }}
              required
            />
          </Field>
        )}

        {triggerType === 'recurring' && (
          <>
            <Field label={t('recurringFrequency')}>
              <div className="flex gap-1.5">
                {(['daily', 'weekly', 'monthly'] as Frequency[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFrequency(f)}
                    className={`flex-1 ${toggleClass(frequency === f)}`}
                  >
                    {f === 'daily' ? t('freqDaily') : f === 'weekly' ? t('freqWeekly') : t('freqMonthly')}
                  </button>
                ))}
              </div>
            </Field>

            <Field label={t('recurringTime')}>
              <input
                className={inputClass}
                type="time"
                value={recurringTime}
                onChange={(e) => setRecurringTime(e.target.value)}
                required
              />
            </Field>

            {frequency === 'weekly' && (
              <Field label={t('recurringDayOfWeek')}>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5, 6, 0].map((d, i) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDayOfWeek(d)}
                      className={`flex-1 py-1.5 rounded-lg text-[11px] font-medium border transition-colors ${
                        dayOfWeek === d
                          ? 'bg-white text-[#0a0a0a] border-white'
                          : 'bg-[#111] text-[#666] border-[#2a2a2a] hover:border-[#444]'
                      }`}
                    >
                      {weekDayLabels[i]}
                    </button>
                  ))}
                </div>
              </Field>
            )}

            {frequency === 'monthly' && (
              <Field label={t('recurringDayOfMonth')}>
                <input
                  className={inputClass}
                  type="number"
                  min={1}
                  max={31}
                  value={dayOfMonth}
                  onChange={(e) => setDayOfMonth(Number(e.target.value))}
                  required
                />
              </Field>
            )}
          </>
        )}

        {triggerType === 'on-domain-visit' && (
          <Field label={t('fieldDomain')}>
            <input
              className={inputClass}
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder={t('placeholderDomain')}
              required
            />
          </Field>
        )}

        <Field label={t('fieldPriority')}>
          <div className="flex gap-2">
            {priorities.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                onClick={() => setPriority(value)}
                className={`flex-1 flex items-center justify-center gap-1.5 ${toggleClass(priority === value)}`}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: priority === value ? '#0a0a0a' : priorityBorder[value] }}
                />
                {label}
              </button>
            ))}
          </div>
        </Field>

        <Field label={t('fieldNote')} error={errors.note}>
          <textarea
            className={`${inputClass} resize-none`}
            value={note}
            onChange={(e) => { setNote(e.target.value); setErrors((p) => ({ ...p, note: '' })) }}
            rows={3}
            placeholder={t('placeholderNote')}
            maxLength={1000}
          />
        </Field>

        <div className="flex gap-2 pt-1">
          <button
            type="submit"
            className="flex-1 bg-white hover:bg-[#e5e5e5] text-[#0a0a0a] text-[13px] font-medium py-2.5 rounded-lg transition-colors"
          >
            {t('save')}
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 bg-[#111] hover:bg-[#1f1f1f] text-[#666] text-[13px] font-medium py-2.5 rounded-lg border border-[#2a2a2a] transition-colors"
          >
            {t('cancel')}
          </button>
        </div>
      </form>
    </div>
  )
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[11px] font-medium text-[#444] uppercase tracking-wider">{label}</span>
      {children}
      {error && <span className="text-[11px] text-red-400">{error}</span>}
    </div>
  )
}

