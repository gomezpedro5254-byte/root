import { useEffect, useState } from 'react'
import { UI_LANGS, type UiLang } from './i18n'
import { oneOf, readJson, writeJson } from './storage'

/** Interface language shared by every root/ page (not personal data). */
export const UI_LANG_KEY = 'root/settings/lang'

export function readUiLang(): UiLang {
  return oneOf(readJson(UI_LANG_KEY), UI_LANGS, 'it')
}

export function useUiLang(): [UiLang, (l: UiLang) => void] {
  const [lang, setLang] = useState<UiLang>(readUiLang)
  useEffect(() => {
    writeJson(UI_LANG_KEY, lang)
    document.documentElement.lang = lang
  }, [lang])
  return [lang, setLang]
}
