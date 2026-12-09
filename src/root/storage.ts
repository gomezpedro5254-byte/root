/**
 * Local persistence for root/ apps.
 *
 * - Data lives only in this browser's localStorage, namespaced per app.
 * - Nothing is ever sent anywhere (the production CSP blocks all network access).
 * - Imported files are size-limited and parsed as plain JSON, then validated
 *   by each app before use (never eval'd, never rendered as HTML).
 */

export const MAX_IMPORT_BYTES = 2 * 1024 * 1024

export function storageKey(app: string, key: string): string {
  return `root/${app}/${key}`
}

export function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? undefined : (JSON.parse(raw) as unknown)
  } catch {
    return undefined
  }
}

export function writeJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false // quota exceeded or storage disabled
  }
}

/** Removes every key belonging to one app. */
export function clearApp(app: string): void {
  const prefix = `root/${app}/`
  const keys: string[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    if (k?.startsWith(prefix)) keys.push(k)
  }
  keys.forEach((k) => localStorage.removeItem(k))
}

export function downloadBlob(data: BlobPart, filename: string, type: string): void {
  const url = URL.createObjectURL(new Blob([data], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export async function readJsonFile(file: File): Promise<unknown> {
  if (file.size > MAX_IMPORT_BYTES) throw new Error('too-large')
  const text = await file.text()
  return JSON.parse(text) as unknown
}

// ---- Tiny schema helpers for validating untrusted JSON ----

export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

export function str(v: unknown, max = 500, fallback = ''): string {
  return typeof v === 'string' ? v.slice(0, max) : fallback
}

export function num(v: unknown, fallback = 0, min = -1e12, max = 1e12): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback
}

export function oneOf<T extends string | number>(v: unknown, options: readonly T[], fallback: T): T {
  return options.includes(v as T) ? (v as T) : fallback
}

export function bool(v: unknown, fallback = false): boolean {
  return typeof v === 'boolean' ? v : fallback
}
