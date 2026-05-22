import { createContext, useContext, useEffect, useState } from 'react'
import { messages, type Locale, type MessageKey } from './i18n'

interface LocaleContextValue {
  locale: Locale
  setLocale: (l: Locale) => void
  t: (key: MessageKey) => string
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: 'es',
  setLocale: () => {},
  t: (key) => messages.es[key],
})

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('es')

  useEffect(() => {
    chrome.storage.local.get('locale', (result) => {
      if (result.locale === 'es' || result.locale === 'en') {
        setLocaleState(result.locale)
      }
    })
  }, [])

  function setLocale(l: Locale) {
    setLocaleState(l)
    chrome.storage.local.set({ locale: l })
  }

  function t(key: MessageKey): string {
    return messages[locale][key]
  }

  return (
    <LocaleContext.Provider value={{ locale, setLocale, t }}>
      {children}
    </LocaleContext.Provider>
  )
}

export function useLocale() {
  return useContext(LocaleContext)
}
