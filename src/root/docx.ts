/**
 * Minimal Word (.docx) writer, zero dependencies, fully local.
 * A .docx is a ZIP (stored, no compression) of three XML files.
 */

export interface DocxRun {
  text: string
  bold?: boolean
  /** Font size in points. */
  size?: number
  /** Hex colour without '#'. */
  color?: string
}

export interface DocxImage {
  data: Uint8Array
  type: 'jpeg' | 'png'
  widthMm: number
  heightMm: number
}

export interface DocxParagraph {
  runs: DocxRun[]
  /** Left indent in mm. */
  indentMm?: number
  /** Space before / after in points. */
  beforePt?: number
  afterPt?: number
  /** Thin rule under the paragraph (section headings). */
  rule?: boolean
  /** Inline picture placed before the runs. */
  image?: DocxImage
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
  const props = [
    r.bold ? '<w:b/>' : '',
    r.color && /^[0-9A-Fa-f]{6}$/.test(r.color) ? `<w:color w:val="${r.color}"/>` : '',
    r.size ? `<w:sz w:val="${Math.round(r.size * 2)}"/>` : '',
  ].join('')
  const rPr = props ? `<w:rPr>${props}</w:rPr>` : ''
  // Line breaks inside a run become <w:br/>.
  const parts = r.text.split('\n').map((t) => `<w:t xml:space="preserve">${esc(t)}</w:t>`)
  return `<w:r>${rPr}${parts.join('<w:br/>')}</w:r>`
}

const EMU_PER_MM = 36000

function imageXml(img: DocxImage, n: number): string {
  const cx = Math.round(img.widthMm * EMU_PER_MM)
  const cy = Math.round(img.heightMm * EMU_PER_MM)
  return (
    `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/>` +
    `<wp:docPr id="${n}" name="Picture ${n}"/>` +
    '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
    `<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${n}" name="image${n}"/><pic:cNvPicPr/></pic:nvPicPr>` +
    `<pic:blipFill><a:blip r:embed="rIdImg${n}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
    `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic>` +
    '</a:graphicData></a:graphic></wp:inline></w:drawing></w:r>'
  )
}

function paragraphXml(p: DocxParagraph, imageNumber: number): string {
  const ind = p.indentMm ? `<w:ind w:left="${Math.round(p.indentMm * TWIPS_PER_MM)}"/>` : ''
  const sp = `<w:spacing w:before="${Math.round((p.beforePt ?? 0) * 20)}" w:after="${Math.round((p.afterPt ?? 0) * 20)}"/>`
  const bdr = p.rule ? '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="2" w:color="111111"/></w:pBdr>' : ''
  const img = p.image ? imageXml(p.image, imageNumber) : ''
  return `<w:p><w:pPr>${bdr}${sp}${ind}</w:pPr>${img}${p.runs.map(runXml).join('')}</w:p>`
}

/** 1-based number of each paragraph's picture (0 when none). */
function imageNumbers(paragraphs: DocxParagraph[]): number[] {
  let n = 0
  return paragraphs.map((p) => (p.image ? ++n : 0))
}

export function documentXml(paragraphs: DocxParagraph[], opts: DocxOptions = {}): string {
  const m = opts.marginMm ?? { top: 20, right: 20, bottom: 20, left: 20 }
  const tw = (mm: number) => Math.round(mm * TWIPS_PER_MM)
  const numbers = imageNumbers(paragraphs)
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"' +
    ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"' +
    ' xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>' +
    paragraphs.map((p, i) => paragraphXml(p, numbers[i]!)).join('') +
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
  const images = paragraphs.flatMap((p) => (p.image ? [p.image] : []))
  const now = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')
  return [
    [
      '[Content_Types].xml',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Default Extension="jpeg" ContentType="image/jpeg"/>' +
        '<Default Extension="png" ContentType="image/png"/>' +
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
        images
          .map(
            (img, i) =>
              `<Relationship Id="rIdImg${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image${i + 1}.${img.type}"/>`,
          )
          .join('') +
        '</Relationships>',
    ],
    ['word/styles.xml', STYLES],
    ['word/document.xml', documentXml(paragraphs, opts)],
  ]
}

export function renderDocx(paragraphs: DocxParagraph[], opts: DocxOptions = {}): Uint8Array<ArrayBuffer> {
  const enc = new TextEncoder()
  const media: Array<[string, Uint8Array]> = paragraphs
    .flatMap((p) => (p.image ? [p.image] : []))
    .map((img, i) => [`word/media/image${i + 1}.${img.type}`, img.data])
  return zipStored([...filesFor(paragraphs, opts).map(([n, s]): [string, Uint8Array] => [n, enc.encode(s)]), ...media])
}

export const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
