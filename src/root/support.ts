/**
 * Donation channels for the root/ collective.
 *
 * Fill in only the platforms you actually use; empty values are hidden.
 * With none filled in, the "Support root/" button is not shown at all.
 * - Only https:// links are accepted. They open the platform's own site in a
 *   new tab: no third-party script, widget or iframe is ever embedded
 *   (the CSP would block them anyway).
 * - No bank details here on purpose: platforms keep the members' personal
 *   data private.
 */

export interface SupportConfig {
  patreon: string
  kofi: string
  githubSponsors: string
  openCollective: string
  liberapay: string
}

export const SUPPORT: SupportConfig = {
  patreon: '', // e.g. 'https://www.patreon.com/<name>'
  kofi: '', // e.g. 'https://ko-fi.com/<name>'
  githubSponsors: '', // e.g. 'https://github.com/sponsors/<user>'
  openCollective: '', // e.g. 'https://opencollective.com/<collective>'
  liberapay: '', // e.g. 'https://liberapay.com/<team>'
}

export function safeHttpsUrl(url: string): string | null {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' ? u.href : null
  } catch {
    return null
  }
}

export function supportLinks(cfg: SupportConfig = SUPPORT): Array<{ label: string; href: string }> {
  const candidates: Array<[string, string]> = [
    ['Patreon', cfg.patreon],
    ['Ko-fi', cfg.kofi],
    ['GitHub Sponsors', cfg.githubSponsors],
    ['Open Collective', cfg.openCollective],
    ['Liberapay', cfg.liberapay],
  ]
  return candidates.flatMap(([label, url]) => {
    const href = safeHttpsUrl(url)
    return href ? [{ label, href }] : []
  })
}
