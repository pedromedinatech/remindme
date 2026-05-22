// Pure validation functions — no side effects, no dependencies.
// Return null = valid, string = error message to display.

export function sanitizeText(s: string): string {
  return s.replace(/[<>]/g, '').trim()
}

export function validateTitle(s: string): string | null {
  const trimmed = s.trim()
  if (!trimmed) return 'El título es obligatorio'
  if (trimmed.length > 200) return 'Máximo 200 caracteres'
  return null
}

export function validateUrl(s: string): string | null {
  const trimmed = s.trim()
  if (!trimmed) return null // optional
  try {
    const url = new URL(trimmed)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return 'URL no válida (solo http/https)'
    }
  } catch {
    return 'URL no válida (solo http/https)'
  }
  return null
}

export function validateNote(s: string): string | null {
  if (s.trim().length > 1000) return 'Máximo 1000 caracteres'
  return null
}

export function validateDatetimeFuture(datetimeLocal: string): string | null {
  if (!datetimeLocal) return 'La fecha es obligatoria'
  const ts = new Date(datetimeLocal).getTime()
  if (isNaN(ts)) return 'Fecha no válida'
  if (ts < Date.now() + 60_000) return 'La fecha debe ser al menos 1 minuto en el futuro'
  return null
}
