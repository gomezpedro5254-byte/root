/**
 * Minimal Word (.docx) writer, zero dependencies, fully local.
 * A .docx is a ZIP (stored, no compression) of three XML files.
 */

export interface DocxRun {
  text: string
  bold?: boolean
  /** Font size in points. */
  size?: number
}

export interface DocxParagraph {
  runs: DocxRun[]
  /** Left indent in mm. */
  indentMm?: number
  /** Space before / after in points. */
  beforePt?: number
  afterPt?: number
}

export interface DocxOptions {
  title?: string
  author?: string
  /** Page margins in mm (A4 page). */
  marginMm?: { top: number; right: number; bottom: number; left: number }
}

import { zipStored } from './zip'

const TWIPS_PER_MM = 1440 / 25.4

function esc(s: string): string {
  // Strip characters that are invalid in XML 1.0, then escape.
  return s
    .replace(/[^\u0009\u000A\u000D -퟿-�]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function runXml(r: DocxRun): string {
  const props = [r.bold ? '<w:b/>' : '', r.size ? `<w:sz w:val="${Math.round(r.size * 2)}"/>` : ''].join('')
  const rPr = props ? `<w:rPr>${props}</w:rPr>` : ''
  // Line breaks inside a run become <w:br/>.
  const parts = r.text.split('\n').map((t) => `<w:t xml:space="preserve">${esc(t)}</w:t>`)
  return `<w:r>${rPr}${parts.join('<w:br/>')}</w:r>`
}

function paragraphXml(p: DocxParagraph): string {
  const ind = p.indentMm ? `<w:ind w:left="${Math.round(p.indentMm * TWIPS_PER_MM)}"/>` : ''
  const sp = `<w:spacing w:before="${Math.round((p.beforePt ?? 0) * 20)}" w:after="${Math.round((p.afterPt ?? 0) * 20)}"/>`
  return `<w:p><w:pPr>${sp}${ind}</w:pPr>${p.runs.map(runXml).join('')}</w:p>`
}

export function documentXml(paragraphs: DocxParagraph[], opts: DocxOptions = {}): string {
  const m = opts.marginMm ?? { top: 20, right: 20, bottom: 20, left: 20 }
  const tw = (mm: number) => Math.round(mm * TWIPS_PER_MM)
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
    paragraphs.map(paragraphXml).join('') +
    `<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="${tw(m.top)}" w:right="${tw(m.right)}" w:bottom="${tw(m.bottom)}" w:left="${tw(m.left)}" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr>` +
    '</w:body></w:document>'
  )
}

const STYLES =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
  '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="21"/><w:lang w:val="it-CH"/></w:rPr></w:rPrDefault>' +
  '<w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
  '</w:styles>'

function filesFor(paragraphs: DocxParagraph[], opts: DocxOptions): Array<[string, string]> {
  const now = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')
  return [
    [
      '[Content_Types].xml',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
        '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
        '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
        '</Types>',
    ],
    [
      '_rels/.rels',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
        '</Relationships>',
    ],
    [
      'docProps/core.xml',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
        `<dc:title>${esc(opts.title ?? '')}</dc:title><dc:creator>${esc(opts.author ?? '')}</dc:creator>` +
        `<dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created></cp:coreProperties>`,
    ],
    [
      'word/_rels/document.xml.rels',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
        '</Relationships>',
    ],
    ['word/styles.xml', STYLES],
    ['word/document.xml', documentXml(paragraphs, opts)],
  ]
}

export function renderDocx(paragraphs: DocxParagraph[], opts: DocxOptions = {}): Uint8Array<ArrayBuffer> {
  const enc = new TextEncoder()
  return zipStored(filesFor(paragraphs, opts).map(([n, s]) => [n, enc.encode(s)]))
}

export const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
