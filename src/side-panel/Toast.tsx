import { useEffect, useRef, useState } from 'react'
import { useLocale } from '../LocaleContext'

interface Props {
  onUndo: () => void
  onCommit: () => void
  duration?: number
}

const DURATION = 5000

export function Toast({ onUndo, onCommit, duration = DURATION }: Props) {
  const { t } = useLocale()
  const [progress, setProgress] = useState(100)
  const commitRef = useRef(onCommit)
  commitRef.current = onCommit

  // Kick off progress bar: transition from 100 → 0 over `duration`ms
  useEffect(() => {
    // Small delay so the transition actually fires after mount
    const raf = requestAnimationFrame(() => setProgress(0))
    return () => cancelAnimationFrame(raf)
  }, [])

  // Commit after duration
  useEffect(() => {
    const timer = setTimeout(() => commitRef.current(), duration)
    return () => clearTimeout(timer)
  }, [duration])

  return (
    <div className="absolute bottom-3 left-3 right-3 z-50">
      <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl overflow-hidden">
        {/* Progress bar */}
        <div
          className="h-0.5 bg-white"
          style={{
            width: `${progress}%`,
            transition: `width ${duration}ms linear`,
          }}
        />

        {/* Content */}
        <div className="flex items-center justify-between px-3.5 py-3">
          <span className="text-[12px] text-[#999] truncate mr-3">{t('undoMessage')}</span>
          <button
            onClick={onUndo}
            className="shrink-0 text-[12px] font-medium text-white hover:text-[#ccc] transition-colors"
          >
            {t('undoButton')}
          </button>
        </div>
      </div>
    </div>
  )
}
