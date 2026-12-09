import { Encodings, Font, FontNames } from '@pdf-lib/standard-fonts'

/**
 * Text metrics shared by the live preview (SVG) and the PDF export.
 * Both use Helvetica metrics (Arial is metric-compatible), so the preview
 * wraps lines exactly where the PDF does.
 */

const regular = Font.load(FontNames.Helvetica)
const bold = Font.load(FontNames.HelveticaBold)
const winAnsi = Encodings.WinAnsi

export const PT_TO_MM = 25.4 / 72

/** Keeps only characters the standard PDF fonts can draw (WinAnsi). */
export function toPdfText(input: string): string {
  let out = ''
  for (const ch of input.normalize('NFC')) {
    const cp = ch.codePointAt(0)!
    if (cp === 0x0a) {
      out += '\n'
      continue
    }
    if (cp < 0x20) continue
    if (winAnsi.canEncodeUnicodeCodePoint(cp)) {
      out += ch
      continue
    }
    const stripped = ch.normalize('NFD').replace(/[̀-ͯ]/g, '')
    if (stripped && [...stripped].every((c) => winAnsi.canEncodeUnicodeCodePoint(c.codePointAt(0)!))) out += stripped
    else out += '?'
  }
  return out
}

/** Width in mm of an already-sanitized single line. */
export function textWidthMm(text: string, sizePt: number, isBold = false): number {
  const font = isBold ? bold : regular
  let units = 0
  for (const ch of text) {
    const cp = ch.codePointAt(0)!
    if (!winAnsi.canEncodeUnicodeCodePoint(cp)) continue
    const glyph = winAnsi.encodeUnicodeCodePoint(cp)
    units += font.getWidthOfGlyph(glyph.name) ?? 0
  }
  return (units / 1000) * sizePt * PT_TO_MM
}

/** Greedy word wrap to a max width (mm). Respects explicit newlines. */
export function wrapText(text: string, sizePt: number, maxWidthMm: number, isBold = false): string[] {
  const lines: string[] = []
  for (const paragraph of toPdfText(text).split('\n')) {
    const words = paragraph.split(/ +/).filter(Boolean)
    if (words.length === 0) {
      lines.push('')
      continue
    }
    let line = ''
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word
      if (textWidthMm(candidate, sizePt, isBold) <= maxWidthMm) {
        line = candidate
        continue
      }
      if (line) lines.push(line)
      // Hard-break words longer than the line.
      let rest = word
      while (textWidthMm(rest, sizePt, isBold) > maxWidthMm && rest.length > 1) {
        let cut = rest.length - 1
        while (cut > 1 && textWidthMm(rest.slice(0, cut), sizePt, isBold) > maxWidthMm) cut--
        lines.push(rest.slice(0, cut))
        rest = rest.slice(cut)
      }
      line = rest
    }
    lines.push(line)
  }
  return lines
}

/** Truncates a line with an ellipsis-free cut to fit a width. */
export function fitText(text: string, sizePt: number, maxWidthMm: number, isBold = false): string {
  let s = toPdfText(text).replace(/\n/g, ' ')
  while (s.length > 0 && textWidthMm(s, sizePt, isBold) > maxWidthMm) s = s.slice(0, -1)
  return s
}
