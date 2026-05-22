# remindme

Chrome extension that saves anything you're looking at and reminds you at the exact moment you choose.

> *"I want to watch this YouTube video but I don't have time right now — remind me on Tuesday at 8pm."*

Built with React 19, Tailwind CSS v4, and Chrome Extension Manifest V3. All data is stored locally in your browser — no account required.

---

## Features

- **Save any page** with one click from the Side Panel or `Ctrl+Shift+S`
- **Natural language scheduling** — type "next Tuesday at 9pm" or "every Monday at 8am"
- **Flexible triggers** — specific date/time, on browser open, recurring, or when you visit a domain
- **Priority system** — urgent, normal, low (affects snooze limits)
- **Native notifications** with action buttons (Open / Snooze / Done)
- **Search & tag filtering** — filter your reminder list in real time
- **Calendar view** — monthly grid with reminder dots by priority
- **Floating tab** — subtle tab on the right edge of any page to open the panel
- **Export** — download all reminders as JSON
- **Bilingual** — English and Spanish

---

## Stack

| Layer | Tech |
|---|---|
| Extension | Chrome MV3, React 19, Tailwind CSS v4 |
| NL parsing | chrono-node (client-side, no API key) |
| Build | Vite + `@crxjs/vite-plugin` |

---

## Getting started

### Prerequisites

- Node.js 20+
- Chrome 114+ (required for Side Panel API)

### 1. Clone and install

```bash
git clone https://github.com/your-username/remindme.git
cd remindme
npm install
```

### 2. Build and load

```bash
npm run build
```

Then in Chrome:
1. Go to `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked** → select the `dist/` folder

### 3. Development

```bash
npm run dev
```

After saving changes, click **Reload** on the extension card in `chrome://extensions`.

---

## Keyboard shortcut

`Ctrl+Shift+S` (Windows/Linux) or `Cmd+Shift+S` (Mac) opens the side panel directly in create mode.

If the shortcut doesn't work, go to `chrome://extensions/shortcuts` and assign it manually.

---

## Project structure

```
src/
├── side-panel/
│   ├── SidePanel.tsx       # Shell: Today/Calendar tabs, search, tag filter
│   ├── CalendarView.tsx    # Monthly calendar grid
│   ├── ReminderCard.tsx    # Card with inline edit, priority, trigger label
│   ├── ReminderForm.tsx    # All trigger types + NL date input
│   ├── SettingsPanel.tsx   # Language, notifications, floating tab toggle
│   ├── Toast.tsx           # Undo toast after completing a reminder
│   └── useReminders.ts     # Reminder state and CRUD
├── background/
│   └── service-worker.ts   # Alarms, notifications, badge, keyboard shortcut
├── content/
│   └── floating-tab.ts     # Floating tab (Shadow DOM) + domain-visit reporting
├── lib/
│   ├── nldate.ts           # Natural language → date via chrono-node
│   └── validation.ts       # Input validation
├── storage.ts              # chrome.storage.local CRUD
└── types.ts                # Shared TypeScript types
```

---

## Status

Available as an unpacked extension for personal use. Chrome Web Store submission planned once the core experience is stable.

---

## Roadmap

- [x] Side Panel — today view + calendar view
- [x] All trigger types (datetime, browser open, recurring, domain visit)
- [x] Natural language date parsing
- [x] Search + tag filtering
- [x] Native notifications with Done / Snooze actions
- [x] Keyboard shortcut to create reminder
- [x] Floating tab
- [x] Export JSON
- [ ] Import JSON
- [ ] Right-click context menu on links
- [ ] Snooze from card UI
- [ ] YouTube timestamp capture

---

## License

MIT
