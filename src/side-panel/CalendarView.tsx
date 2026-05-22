import { useState, useMemo } from 'react'
import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameDay,
  isSameMonth,
  isToday,
  format,
  addMonths,
  subMonths,
} from 'date-fns'
import { es } from 'date-fns/locale'
import { useLocale } from '../LocaleContext'
import type { Priority, Reminder } from '../types'
import { ReminderCard } from './ReminderCard'

interface Props {
  reminders: Reminder[]
  onComplete: (id: string) => void
  onDelete: (id: string) => void
  onEdit: (id: string, changes: Partial<Reminder>) => void
}

const PRIORITY_ORDER: Priority[] = ['urgent', 'normal', 'low']
const PRIORITY_DOT_COLOR: Record<Priority, string> = {
  urgent: '#ffffff',
  normal: '#555555',
  low: '#333333',
}

const WEEK_DAYS = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do']

export function CalendarView({ reminders, onComplete, onDelete, onEdit }: Props) {
  const { t, locale } = useLocale()
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [selectedDay, setSelectedDay] = useState<Date | null>(null)
  const [leavingId, setLeavingId] = useState<string | null>(null)

  // Build a map: dateKey → sorted reminder list
  const remindersByDate = useMemo(() => {
    const map = new Map<string, Reminder[]>()
    for (const r of reminders) {
      if (!r.triggerAt) continue
      const key = format(new Date(r.triggerAt), 'yyyy-MM-dd')
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(r)
    }
    for (const [key, list] of map) {
      map.set(key, list.sort(
        (a, b) => PRIORITY_ORDER.indexOf(a.priority) - PRIORITY_ORDER.indexOf(b.priority)
      ))
    }
    return map
  }, [reminders])

  // Calendar grid: full weeks covering the month
  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(currentMonth)
    const monthEnd = endOfMonth(currentMonth)
    const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 })
    const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 1 })
    return eachDayOfInterval({ start: gridStart, end: gridEnd })
  }, [currentMonth])

  const selectedDayReminders = useMemo(() => {
    if (!selectedDay) return []
    const key = format(selectedDay, 'yyyy-MM-dd')
    return remindersByDate.get(key) ?? []
  }, [selectedDay, remindersByDate])

  function handleLeaveEnd() {
    if (!leavingId) return
    onComplete(leavingId)
    setLeavingId(null)
  }

  return (
    <div className="flex flex-col gap-4 px-1">
      {/* Month header */}
      <div className="flex items-center justify-between px-1">
        <button
          onClick={() => { setCurrentMonth(subMonths(currentMonth, 1)); setSelectedDay(null) }}
          className="w-7 h-7 flex items-center justify-center rounded-lg text-[#555] hover:text-[#f5f5f5] hover:bg-[#1f1f1f] transition-colors"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M9 11L5 7l4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>
        <span className="text-[13px] font-medium text-[#f5f5f5] capitalize">
          {format(currentMonth, 'MMMM yyyy', { locale: locale === 'es' ? es : undefined })}
        </span>
        <button
          onClick={() => { setCurrentMonth(addMonths(currentMonth, 1)); setSelectedDay(null) }}
          className="w-7 h-7 flex items-center justify-center rounded-lg text-[#555] hover:text-[#f5f5f5] hover:bg-[#1f1f1f] transition-colors"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M5 3l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>
      </div>

      {/* Week day headers */}
      <div className="grid grid-cols-7">
        {WEEK_DAYS.map((d) => (
          <div key={d} className="flex justify-center">
            <span className="text-[10px] font-medium text-[#444]">{d}</span>
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7 gap-y-1">
        {calendarDays.map((day) => {
          const key = format(day, 'yyyy-MM-dd')
          const dayReminders = remindersByDate.get(key) ?? []
          const isCurrentMonth = isSameMonth(day, currentMonth)
          const isSelected = selectedDay ? isSameDay(day, selectedDay) : false
          const isTodayDay = isToday(day)

          const reminderDots = dayReminders.slice(0, 3)

          return (
            <button
              key={key}
              onClick={() => setSelectedDay(isSelected ? null : day)}
              className={`flex flex-col items-center py-1 rounded-lg transition-colors ${
                isSelected
                  ? 'bg-[#2a2a2a]'
                  : isTodayDay
                    ? 'bg-[#1f1f1f]'
                    : 'hover:bg-[#1a1a1a]'
              }`}
            >
              <span
                className={`text-[12px] leading-none ${
                  !isCurrentMonth
                    ? 'text-[#333]'
                    : isTodayDay
                      ? 'text-white font-semibold'
                      : isSelected
                        ? 'text-[#f5f5f5] font-medium'
                        : 'text-[#aaa]'
                }`}
              >
                {format(day, 'd')}
              </span>

              {/* Priority dots */}
              <div className="flex gap-[2px] mt-1 h-[5px]">
                {reminderDots.map((r, i) => (
                  <span
                    key={i}
                    className="w-[4px] h-[4px] rounded-full shrink-0"
                    style={{ backgroundColor: PRIORITY_DOT_COLOR[r.priority] }}
                  />
                ))}
              </div>
            </button>
          )
        })}
      </div>

      {/* Selected day details */}
      {selectedDay && (
        <div className="flex flex-col gap-2 mt-1">
          <div className="flex items-center gap-2">
            <div className="flex-1 h-px bg-[#1f1f1f]" />
            <span className="text-[11px] text-[#444] shrink-0">
              {format(selectedDay, locale === 'es' ? "d 'de' MMMM" : 'MMMM d', { locale: locale === 'es' ? es : undefined })}
            </span>
            <div className="flex-1 h-px bg-[#1f1f1f]" />
          </div>

          {selectedDayReminders.length > 0 ? (
            <div className="flex flex-col gap-1.5">
              {selectedDayReminders.map((r) => (
                <ReminderCard
                  key={r.id}
                  reminder={r}
                  onComplete={(id) => setLeavingId(id)}
                  onDelete={onDelete}
                  onEdit={onEdit}
                  isLeaving={leavingId === r.id}
                  onLeaveEnd={handleLeaveEnd}
                />
              ))}
            </div>
          ) : (
            <p className="text-[12px] text-[#333] text-center py-3">{t('noReminders')}</p>
          )}
        </div>
      )}
    </div>
  )
}
