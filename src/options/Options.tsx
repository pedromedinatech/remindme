import { useEffect, useState } from 'react'
import { getReminders, saveReminder } from '../storage'
import type { Reminder } from '../types'

export function Options() {
  const [reminders, setReminders] = useState<Reminder[]>([])

  useEffect(() => {
    getReminders().then(setReminders)
  }, [])

  async function exportJSON() {
    const data = JSON.stringify(reminders, null, 2)
    const blob = new Blob([data], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'remindme-backup.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  async function importJSON(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const text = await file.text()
    const data = JSON.parse(text) as Reminder[]
    for (const r of data) {
      await saveReminder(r)
    }
    setReminders(await getReminders())
  }

  const done = reminders.filter((r) => r.status === 'done')
  const pending = reminders.filter((r) => r.status === 'pending' || r.status === 'snoozed')

  return (
    <div className="max-w-2xl mx-auto p-6 font-sans">
      <h1 className="text-xl font-bold text-gray-800 mb-6">remindme — Opciones</h1>

      <section className="mb-8">
        <h2 className="text-sm font-semibold text-gray-600 uppercase tracking-wide mb-3">
          Resumen
        </h2>
        <div className="flex gap-4">
          <Stat label="Pendientes" value={pending.length} />
          <Stat label="Completados" value={done.length} />
          <Stat label="Total" value={reminders.length} />
        </div>
      </section>

      <section className="mb-8">
        <h2 className="text-sm font-semibold text-gray-600 uppercase tracking-wide mb-3">
          Historial
        </h2>
        {done.length === 0 ? (
          <p className="text-sm text-gray-400">Sin recordatorios completados</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {done.map((r) => (
              <li key={r.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200">
                <span className="text-sm line-through text-gray-400">{r.title}</span>
                <span className="text-xs text-gray-400">
                  {r.completedAt ? new Date(r.completedAt).toLocaleDateString('es-ES') : '—'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="text-sm font-semibold text-gray-600 uppercase tracking-wide mb-3">
          Datos
        </h2>
        <div className="flex gap-3">
          <button
            onClick={exportJSON}
            className="text-sm bg-gray-800 hover:bg-gray-700 text-white px-4 py-2 rounded-md transition-colors"
          >
            Exportar JSON
          </button>
          <label className="text-sm bg-white border border-gray-300 hover:border-gray-400 text-gray-700 px-4 py-2 rounded-md cursor-pointer transition-colors">
            Importar JSON
            <input type="file" accept=".json" className="hidden" onChange={importJSON} />
          </label>
        </div>
      </section>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col items-center p-4 bg-gray-50 rounded-lg border border-gray-200 flex-1">
      <span className="text-2xl font-bold text-gray-800">{value}</span>
      <span className="text-xs text-gray-500 mt-1">{label}</span>
    </div>
  )
}
