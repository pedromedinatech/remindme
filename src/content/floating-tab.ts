// Floating tab content script — injected on all http/https pages
// Uses Shadow DOM to isolate styles from host page

;(function () {
  // Skip non-web pages (safety — manifest already filters, but just in case)
  if (
    location.protocol === 'chrome:' ||
    location.protocol === 'chrome-extension:' ||
    location.protocol === 'about:' ||
    location.protocol === 'edge:'
  ) {
    return
  }

  const ICON_URL = chrome.runtime.getURL('icons/icon48.png')

  // Bell SVG fallback if icon fails to load
  const BELL_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#222" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>`

  let host: HTMLDivElement | null = null
  let shadow: ShadowRoot | null = null

  function createTab() {
    if (host) return // already created

    host = document.createElement('div')
    host.id = 'remindme-floating-tab-host'
    host.style.cssText = 'all: initial; position: fixed; z-index: 2147483647; top: 0; left: 0; width: 0; height: 0; pointer-events: none;'
    document.body.appendChild(host)

    shadow = host.attachShadow({ mode: 'closed' })

    const style = document.createElement('style')
    style.textContent = `
      .remindme-tab {
        position: fixed;
        right: 0;
        top: 50%;
        transform: translateY(-50%) translateX(30px);
        width: 48px;
        height: 64px;
        background: #ffffff;
        border: 1px solid #e0e0e0;
        border-right: none;
        border-radius: 14px 0 0 14px;
        box-shadow: -2px 0 8px rgba(0, 0, 0, 0.12);
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: transform 250ms ease-out;
        pointer-events: auto;
        box-sizing: border-box;
        padding: 0;
      }
      .remindme-tab:hover {
        transform: translateY(-50%) translateX(0);
      }
      .remindme-tab img {
        width: 28px;
        height: 28px;
        pointer-events: none;
        user-select: none;
        -webkit-user-drag: none;
        display: block;
      }
      .remindme-tab .fallback-icon {
        width: 28px;
        height: 28px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
    `

    const tab = document.createElement('div')
    tab.className = 'remindme-tab'

    const img = document.createElement('img')
    img.src = ICON_URL
    img.alt = ''
    img.draggable = false
    img.onerror = () => {
      img.remove()
      const fallback = document.createElement('div')
      fallback.className = 'fallback-icon'
      fallback.innerHTML = BELL_SVG
      tab.appendChild(fallback)
    }
    tab.appendChild(img)

    tab.addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'OPEN_SIDE_PANEL' })
    })

    shadow.appendChild(style)
    shadow.appendChild(tab)
  }

  function removeTab() {
    if (host) {
      host.remove()
      host = null
      shadow = null
    }
  }

  // Read preference and create/destroy accordingly
  function applyPreference(enabled: boolean) {
    if (enabled) {
      createTab()
    } else {
      removeTab()
    }
  }

  // Report domain visit so the service worker can fire on-domain-visit reminders
  if (location.hostname) {
    chrome.runtime.sendMessage({ type: 'DOMAIN_VISIT', domain: location.hostname })
  }

  // Initial load
  chrome.storage.local.get({ floatingTabEnabled: true }, (result) => {
    applyPreference(result.floatingTabEnabled)
  })

  // Listen for real-time changes
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.floatingTabEnabled) {
      applyPreference(changes.floatingTabEnabled.newValue)
    }
  })
})()
