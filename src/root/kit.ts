import { useCallback, useEffect, useState } from 'react'
import { ROOT_APPS } from './apps'
import { readJson, writeJson } from './storage'

/**
 * "My toolkit": the tools a person picked for everyday use, in their order.
 * Stored once for the whole site, so every tool and the home page share it.
 */
export const KIT_KEY = 'root/settings/kit'

const AVAILABLE = new Set(ROOT_APPS.filter((a) => a.status === 'available' && a.path).map((a) => a.slug))

export function parseKit(v: unknown): string[] {
  if (!Array.isArray(v)) return []
  return [...new Set(v.filter((s): s is string => typeof s === 'string' && AVAILABLE.has(s)))]
}

export function moveIn(list: string[], slug: string, delta: -1 | 1): string[] {
  const i = list.indexOf(slug)
  const j = i + delta
  if (i < 0 || j < 0 || j >= list.length) return list
  const next = [...list]
  ;[next[i], next[j]] = [next[j]!, next[i]!]
  return next
}

export function useKit() {
  const [kit, setKit] = useState<string[]>(() => parseKit(readJson(KIT_KEY)))

  // Another tab or tool changed the toolkit: follow it.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => e.key === KIT_KEY && setKit(parseKit(readJson(KIT_KEY)))
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const save = useCallback((fn: (k: string[]) => string[]) => {
    setKit((k) => {
      const next = fn(k)
      writeJson(KIT_KEY, next)
      return next
    })
  }, [])

  return {
    kit,
    has: (slug: string) => kit.includes(slug),
    add: (slug: string) => save((k) => (k.includes(slug) || !AVAILABLE.has(slug) ? k : [...k, slug])),
    remove: (slug: string) => save((k) => k.filter((s) => s !== slug)),
    move: (slug: string, delta: -1 | 1) => save((k) => moveIn(k, slug, delta)),
  }
}
