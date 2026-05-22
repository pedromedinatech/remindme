import { useEffect, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { useLocale } from '../LocaleContext'
import type { Locale } from '../i18n'
import { getReminders } from '../storage'

interface Props {
  onBack: () => void
}

export function SettingsPanel({ onBack }: Props) {
  const { locale, setLocale, t } = useLocale()
  const [dailyNotif, setDailyNotif] = useState(false)
  const [notifTime, setNotifTime] = useState('21:00')
  const [floatingTab, setFloatingTab] = useState(true)

  useEffect(() => {
    chrome.storage.local.get({ dailyNotification: false, notificationTime: '21:00', floatingTabEnabled: true }, (result: Record<string, unknown>) => {
      setDailyNotif(result.dailyNotification)
      setNotifTime(result.notificationTime)
      setFloatingTab(result.floatingTabEnabled)
    })
  }, [])

  function handleToggleFloatingTab(val: boolean) {
    setFloatingTab(val)
    chrome.storage.local.set({ floatingTabEnabled: val })
  }

  function handleToggleNotif(val: boolean) {
    setDailyNotif(val)
    chrome.storage.local.set({ dailyNotification: val })
  }

  function handleTimeChange(val: string) {
    setNotifTime(val)
    chrome.storage.local.set({ notificationTime: val })
  }

async function handleExportData() {
    const reminders = await getReminders()
    const blob = new Blob([JSON.stringify(reminders, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'remindme-export.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="h-screen flex flex-col bg-[#0a0a0a] absolute inset-0 z-40 animate-slide-in-right">
      {/* Header */}
      <div className="flex items-center justify-between px-4 pt-4 pb-3">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 text-[12px] text-[#888] hover:text-[#f5f5f5] transition-colors cursor-pointer"
        >
          <ArrowLeft size={14} />
          {t('back')}
        </button>
        <span className="text-[13px] font-semibold text-[#f5f5f5]">{t('settingsTitle')}</span>
      </div>

      <div className="h-px bg-[#1f1f1f] mx-4" />

      <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-6">

        {/* GENERAL */}
        <section className="flex flex-col gap-3">
          <h3 className="text-[10px] font-semibold text-[#444] uppercase tracking-widest">{t('sectionGeneral')}</h3>

          {/* Language */}
          <div className="flex items-center justify-between">
            <span className="text-[12px] text-[#ccc]">{t('language')}</span>
            <div className="flex rounded-lg border border-[#2a2a2a] overflow-hidden">
              {(['es', 'en'] as Locale[]).map((l) => (
                <button
                  key={l}
                  onClick={() => setLocale(l)}
                  className={`text-[10px] font-medium px-2.5 py-1 transition-colors cursor-pointer ${
                    locale === l
                      ? 'bg-white text-[#0a0a0a]'
                      : 'text-[#555] hover:text-[#f5f5f5] hover:bg-[#1a1a1a]'
                  }`}
                >
                  {l.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          {/* Daily notification */}
          <div className="flex items-center justify-between">
            <span className="text-[12px] text-[#ccc]">{t('dailyNotification')}</span>
            <button
              onClick={() => handleToggleNotif(!dailyNotif)}
              className={`w-9 h-5 rounded-full transition-colors relative cursor-pointer ${dailyNotif ? 'bg-white' : 'bg-[#333]'}`}
            >
              <div className={`w-3.5 h-3.5 rounded-full absolute top-[3px] transition-all ${dailyNotif ? 'right-[3px] bg-[#0a0a0a]' : 'left-[3px] bg-[#666]'}`} />
            </button>
          </div>

          {dailyNotif && (
            <div className="flex items-center justify-between">
              <span className="text-[12px] text-[#ccc]">{t('notificationTime')}</span>
              <input
                type="time"
                value={notifTime}
                onChange={(e) => handleTimeChange(e.target.value)}
                className="bg-[#111] border border-[#2a2a2a] rounded-lg px-2 py-1 text-[11px] text-[#f5f5f5] focus:outline-none focus:border-[#444]"
              />
            </div>
          )}

          {/* Floating tab */}
          <div className="flex items-center justify-between">
            <span className="text-[12px] text-[#ccc]">{t('floatingTab')}</span>
            <button
              onClick={() => handleToggleFloatingTab(!floatingTab)}
              className={`w-9 h-5 rounded-full transition-colors relative cursor-pointer ${floatingTab ? 'bg-white' : 'bg-[#333]'}`}
            >
              <div className={`w-3.5 h-3.5 rounded-full absolute top-[3px] transition-all ${floatingTab ? 'right-[3px] bg-[#0a0a0a]' : 'left-[3px] bg-[#666]'}`} />
            </button>
          </div>
        </section>

        {/* DATA */}
        <section className="flex flex-col gap-3">
          <h3 className="text-[10px] font-semibold text-[#444] uppercase tracking-widest">{t('sectionPrivacy')}</h3>
          <button
            onClick={handleExportData}
            className="text-left text-[12px] text-[#ccc] hover:text-[#f5f5f5] transition-colors cursor-pointer"
          >
            {t('exportData')}
          </button>
        </section>

      </div>

    </div>
  )
}
