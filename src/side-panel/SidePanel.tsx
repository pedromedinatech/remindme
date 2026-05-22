import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, Calendar, Settings, Search, X } from 'lucide-react'
import { useLocale } from '../LocaleContext'
import type { Reminder } from '../types'
import { ReminderCard } from './ReminderCard'
import { ReminderForm } from './ReminderForm'
import { Toast } from './Toast'
import { CalendarView } from './CalendarView'
import { SettingsPanel } from './SettingsPanel'
import { ExpandableTabs } from '../components/ui/expandable-tabs'
import { useReminders } from './useReminders'

type View = 'quick' | 'calendar' | 'create' | 'settings'

const EMPTY_MESSAGES = [
  'All clear',
  'Nothing pending',
  'Clean slate',
  'Nothing here',
]

const VIEW_INDEX: Record<'quick' | 'calendar', number> = {
  quick: 0,
  calendar: 1,
}

const TABS = [
  { title: 'Today', icon: CalendarDays },
  { title: 'Calendar', icon: Calendar },
]

function startOfToday() {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

export function SidePanel() {
  const [view, setView] = useState<View>('quick')
  // 'local' userId — all data stored in chrome.storage.local, no cloud sync
  const { reminders, add, complete, remove, edit } = useReminders()
  const { t } = useLocale()

  const [search, setSearch] = useState('')
  const [showSearch, setShowSearch] = useState(false)
  const [selectedTag, setSelectedTag] = useState<string | null>(null)

  // Keyboard shortcut (Ctrl+Shift+S): service worker sets openToCreate flag
  useEffect(() => {
    function checkOpenToCreate() {
      chrome.storage.local.get('openToCreate', (result: Record<string, unknown>) => {
        if (result.openToCreate) {
          chrome.storage.local.remove('openToCreate')
          setView('create')
        }
      })
    }
    checkOpenToCreate()
    const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && changes.openToCreate?.newValue) {
        chrome.storage.local.remove('openToCreate')
        setView('create')
      }
    }
    chrome.storage.onChanged.addListener(listener)
    return () => chrome.storage.onChanged.removeListener(listener)
  }, [])

  const [leavingId, setLeavingId] = useState<string | null>(null)
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set())
  const [undoPending, setUndoPending] = useState<{ id: string; title: string } | null>(null)
  const undoPendingRef = useRef(undoPending)
  undoPendingRef.current = undoPending

  const pending = useMemo(
    () => reminders.filter((r) => r.status === 'pending' || r.status === 'snoozed'),
    [reminders]
  )

  const visible = useMemo(
    () => pending.filter((r) => !hiddenIds.has(r.id)),
    [pending, hiddenIds]
  )

  const filtered = useMemo(() => {
    let result = visible
    if (search.trim()) {
      const q = search.toLowerCase()
      result = result.filter(
        (r) => r.title.toLowerCase().includes(q) || r.tags.some((tag) => tag.toLowerCase().includes(q))
      )
    }
    if (selectedTag) {
      result = result.filter((r) => r.tags.includes(selectedTag))
    }
    return result
  }, [visible, search, selectedTag])

  const allTags = useMemo(() => {
    const set = new Set<string>()
    pending.forEach((r) => r.tags.forEach((tag) => set.add(tag)))
    return Array.from(set).sort()
  }, [pending])

  const todayReminders = useMemo(() => {
    const start = startOfToday()
    const d = new Date()
    d.setHours(23, 59, 59, 999)
    const end = d.getTime()
    return filtered.filter((r) => r.triggerAt != null && r.triggerAt >= start && r.triggerAt <= end)
  }, [filtered])

  const onBrowserOpenReminders = useMemo(
    () => filtered.filter((r) => r.trigger.type === 'on-browser-open'),
    [filtered]
  )

  const onDomainVisitReminders = useMemo(
    () => filtered.filter((r) => r.trigger.type === 'on-domain-visit'),
    [filtered]
  )

  const commitPending = useCallback(() => {
    const current = undoPendingRef.current
    if (current) {
      complete(current.id)
      setUndoPending(null)
    }
  }, [complete])

  const handleComplete = useCallback((id: string) => {
    commitPending()
    setLeavingId(id)
  }, [commitPending])

  const handleLeaveEnd = useCallback(() => {
    const id = leavingId
    if (!id) return
    setHiddenIds((prev) => new Set(prev).add(id))
    setLeavingId(null)
    const reminder = reminders.find((r) => r.id === id)
    setUndoPending({ id, title: reminder?.title ?? '' })
  }, [leavingId, reminders])

  const handleUndo = useCallback(() => {
    if (!undoPending) return
    setHiddenIds((prev) => {
      const next = new Set(prev)
      next.delete(undoPending.id)
      return next
    })
    setUndoPending(null)
  }, [undoPending])

  const handleCommit = useCallback((id: string) => {
    complete(id)
    setUndoPending(null)
  }, [complete])

  const renderCard = (r: Reminder) => (
    <ReminderCard
      key={r.id}
      reminder={r}
      onComplete={handleComplete}
      onDelete={remove}
      onEdit={edit}
      isLeaving={leavingId === r.id}
      onLeaveEnd={handleLeaveEnd}
    />
  )

  if (view === 'create') {
    return <ReminderForm onSave={(r) => { add(r); setView('quick') }} onCancel={() => setView('quick')} />
  }

  if (view === 'settings') {
    return <SettingsPanel onBack={() => setView('quick')} />
  }

  return (
    <div className="h-screen flex flex-col bg-[#0a0a0a] relative">
      {/* Header */}
      <div className="flex items-center justify-between px-4 pt-4 pb-3">
        {/* Logo */}
        <div
          role="img"
          aria-label="remindme"
          className="logo-mask shrink-0"
          style={{
            height: 22,
            width: 22,
            backgroundColor: '#f5f5f5',
            WebkitMaskImage: `url(${chrome.runtime.getURL('icons/logo-white-128.png')})`,
            maskImage: `url(${chrome.runtime.getURL('icons/logo-white-128.png')})`,
          }}
        />

        <div className="flex items-center gap-1.5">
          {/* Search */}
          <button
            onClick={() => { setShowSearch((v) => !v); if (showSearch) { setSearch(''); setSelectedTag(null) } }}
            className={`w-7 h-7 flex items-center justify-center rounded-lg transition-colors cursor-pointer ${showSearch ? 'text-white bg-[#1f1f1f]' : 'text-[#888] hover:text-white hover:bg-[#1f1f1f]'}`}
            title="Search"
          >
            <Search size={13} />
          </button>

          {/* New reminder */}
          <button
            onClick={() => setView('create')}
            className="text-[#888] hover:text-white w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[#1f1f1f] transition-colors cursor-pointer"
            title={t('newReminder')}
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M7 1v12M1 7h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
          </button>

          {/* Settings */}
          <button
            onClick={() => setView('settings')}
            className="text-[#888] hover:text-white w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[#1f1f1f] transition-colors cursor-pointer"
            title={t('settings')}
          >
            <Settings size={14} />
          </button>
        </div>
      </div>

      <div className="h-px bg-[#1f1f1f] mx-4" />

      {/* Search bar + tag chips */}
      {showSearch && (
        <div className="px-3 pt-3 flex flex-col gap-2">
          <div className="relative">
            <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#444] pointer-events-none" />
            <input
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className="w-full bg-[#111] border border-[#2a2a2a] rounded-lg pl-7 pr-7 py-1.5 text-[12px] text-[#f5f5f5] placeholder:text-[#333] focus:outline-none focus:border-[#444]"
            />
            {search && (
              <button onClick={() => setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-[#444] hover:text-[#888]">
                <X size={12} />
              </button>
            )}
          </div>
          {allTags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {allTags.map((tag) => (
                <button
                  key={tag}
                  onClick={() => setSelectedTag(selectedTag === tag ? null : tag)}
                  className={`text-[10px] px-2 py-0.5 rounded-full border transition-colors cursor-pointer ${
                    selectedTag === tag
                      ? 'bg-white text-[#0a0a0a] border-white'
                      : 'bg-transparent text-[#555] border-[#2a2a2a] hover:border-[#444] hover:text-[#888]'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-3 py-3 pb-24 flex flex-col gap-4">
        {view === 'quick' && (
          <>
            <Section title={t('today')} reminders={todayReminders} renderCard={renderCard} />
            <Section title={t('onBrowserOpen')} reminders={onBrowserOpenReminders} renderCard={renderCard} />
            <Section title={t('onDomainVisit')} reminders={onDomainVisitReminders} renderCard={renderCard} />
            {todayReminders.length === 0 && onBrowserOpenReminders.length === 0 && onDomainVisitReminders.length === 0 && (
              <Empty />
            )}
          </>
        )}

        {view === 'calendar' && (
          <CalendarView
            reminders={pending}
            onComplete={handleComplete}
            onDelete={remove}
            onEdit={edit}
          />
        )}
      </div>

      {/* Bottom tab bar */}
      <ExpandableTabs
        tabs={TABS}
        activeColor="text-[#f5f5f5]"
        activeIndex={VIEW_INDEX[view as 'quick' | 'calendar']}
        onChange={(i) => {
          if (i === 0) setView('quick')
          else if (i === 1) setView('calendar')
        }}
        className="absolute bottom-3 left-3 right-3 justify-center"
      />

      {/* Undo toast */}
      {undoPending && (
        <Toast
          key={undoPending.id}
          onUndo={handleUndo}
          onCommit={() => handleCommit(undoPending.id)}
        />
      )}
    </div>
  )
}

function Section({
  title,
  reminders,
  renderCard,
}: {
  title: string
  reminders: Reminder[]
  renderCard: (r: Reminder) => React.ReactNode
}) {
  if (reminders.length === 0) return null

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[10px] font-semibold text-[#444] uppercase tracking-widest px-1 mb-0.5">
        {title}
      </span>
      <div className="flex flex-col gap-1.5">
        {reminders.map((r) => renderCard(r))}
      </div>
    </div>
  )
}

function Empty() {
  const message = useMemo(
    () => EMPTY_MESSAGES[Math.floor(Math.random() * EMPTY_MESSAGES.length)],
    []
  )

  return (
    <div className="flex flex-col items-center justify-center gap-2 py-10">
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" className="text-[#2a2a2a]">
        <circle cx="10" cy="10" r="9" stroke="currentColor" strokeWidth="1.5" />
        <path d="M7 10l2 2 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <p className="text-[12px] text-[#333]">{message}</p>
    </div>
  )
}
