# remindme — Chrome Extension

Chrome Extension (Manifest V3) for saving pages and scheduling reminders. Core use case: "I want to watch this video but don't have time now — remind me on Tuesday at 8pm".

Compatible with Chrome, Brave, Edge, Opera, Vivaldi, Arc. Firefox out of scope.

---

## Stack

- **Chrome MV3** + **React 19** + **Tailwind CSS v4**
- **Chrome Alarms API** — reminders that survive closing the browser
- **Chrome Notifications API** — native notifications with action buttons
- **Chrome Side Panel API** — native side panel (requires Chrome 114+)
- **chrono-node** — natural language date parsing (client-side, no API key)
- **Vite** + **`@crxjs/vite-plugin`** — build and hot reload
- **Supabase** — available for future cloud sync (currently unused; all data is local)

---

## Architecture

All reminder data is stored in `chrome.storage.local`. No authentication wall, no cloud sync in the current release. Supabase client exists in `src/lib/supabase.ts` for future use but silently fails if env vars are absent.

---

## Project structure

```
src/
├── side-panel/
│   ├── SidePanel.tsx       # Main shell: Today/Calendar tabs, search, tag filter
│   ├── CalendarView.tsx    # Monthly calendar grid
│   ├── ReminderCard.tsx    # Card with inline edit, priority, trigger label
│   ├── ReminderForm.tsx    # Reminder creation (all trigger types)
│   ├── SettingsPanel.tsx   # Language, daily notification, floating tab
│   ├── Toast.tsx           # Undo toast after completing a reminder
│   ├── useReminders.ts     # Reminder state, CRUD, optimistic UI
│   └── useAuth.ts          # Supabase session (unused by UI, kept for future sync)
├── background/
│   └── service-worker.ts   # Alarms, notifications, badge, keyboard shortcut handler
├── content/
│   └── floating-tab.ts     # Floating tab on all pages (Shadow DOM), domain-visit reporting
└── lib/
    ├── nldate.ts           # Natural language → TriggerConfig (chrono-node)
    ├── supabase.ts         # Supabase client with chromeStorageAdapter
    ├── remindersDb.ts      # CRUD Supabase + offline queue + local→cloud migration
    ├── storage.ts          # chrome.storage.local CRUD
    └── validation.ts       # Input validation (title, URL, note, datetime)
```

---

## Data model

```typescript
interface Reminder {
  id: string
  title: string
  url?: string
  note?: string
  trigger: TriggerConfig
  priority: 'urgent' | 'normal' | 'low'
  tags: string[]
  status: 'pending' | 'snoozed' | 'done' | 'archived'
  snoozeCount: number
  maxSnoozes: number        // urgent:3, normal:5, low:7
  createdAt: number
  updatedAt: number
  triggerAt?: number        // computed timestamp for alarms
}

type TriggerConfig =
  | { type: 'datetime'; datetime: number }
  | { type: 'on-browser-open' }
  | { type: 'on-new-tab' }
  | { type: 'after-delay'; delayMs: number }
  | { type: 'recurring'; frequency: 'daily'|'weekly'|'monthly'; time: string; dayOfWeek?: number; dayOfMonth?: number }
  | { type: 'on-domain-visit'; domain: string }
```

---

## Features

- **Natural language scheduling** — type "next Tuesday at 9pm" or "every Monday" in the When field; parsed by chrono-node client-side
- **Trigger types** — Date & time, Browser open, Recurring (daily/weekly/monthly), Domain visit
- **Search** — filter reminders by title or tag in real time
- **Tag filtering** — click a tag chip to filter the list
- **Keyboard shortcut** — `Ctrl+Shift+S` / `Cmd+Shift+S` opens the side panel in create mode
- **Calendar view** — monthly grid with reminder dots
- **Floating tab** — peeks from the right edge of any page; configurable in Settings
- **Undo toast** — completing a reminder shows a timed undo option
- **Export** — export all reminders as JSON

---

## MV3 rules

- **Service Worker suspends** after ~30s — never store state in module variables, always read from `chrome.storage` on each activation
- **Chrome Alarms** have minimum ~1 minute precision
- **`sendMessage` async**: listener must `return true` to keep the channel open
- **Supabase in extension**: uses `chromeStorageAdapter` instead of localStorage; `detectSessionInUrl: false`

---

## Workflow

- **Minimal changes**: root cause fixes, minimal blast radius
- **Before shipping**: would a senior engineer approve this?
- **UI**: inspired by patterns from https://21st.dev, minimal React components with Tailwind
