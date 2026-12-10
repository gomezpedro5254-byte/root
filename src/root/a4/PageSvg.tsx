import { memo } from 'react'
import { A4, COLORS, type Op, type Page } from './draw'
import { crossGeometry } from './cross'
import { qrRuns } from './qr'

/**
 * Renders one A4 page drawing list as vector SVG (mm units).
 * Used for the live preview and for printing — same ops as the PDF.
 * Text is passed as React children, so it is always escaped.
 */

const PT = 25.4 / 72
const FONT = "Helvetica, Arial, 'Liberation Sans', sans-serif"

function OpEl({ op }: { op: Op }) {
  switch (op.t) {
    case 'text':
      return (
        <text
          x={op.x}
          y={op.y}
          fontSize={op.size * PT}
          fontWeight={op.bold ? 700 : 400}
          textAnchor={op.align === 'right' ? 'end' : 'start'}
          fill={COLORS[op.color ?? 'ink']}
          xmlSpace="preserve"
        >
          {op.s}
        </text>
      )
    case 'line':
      return (
        <line
          x1={op.x1}
          y1={op.y1}
          x2={op.x2}
          y2={op.y2}
          stroke={COLORS[op.color ?? 'ink']}
          strokeWidth={op.w}
          strokeDasharray={op.dash?.join(' ')}
        />
      )
    case 'rect':
      return <rect x={op.x} y={op.y} width={op.w} height={op.h} fill={COLORS[op.fill]} />
    case 'corners': {
      const k = 3
      const { x, y, w, h } = op
      const d = [
        `M${x} ${y + k}V${y}H${x + k}`,
        `M${x + w - k} ${y}H${x + w}V${y + k}`,
        `M${x} ${y + h - k}V${y + h}H${x + k}`,
        `M${x + w - k} ${y + h}H${x + w}V${y + h - k}`,
      ].join('')
      return <path d={d} fill="none" stroke={COLORS.ink} strokeWidth={0.25} />
    }
    case 'image':
      return <image href={op.src} x={op.x} y={op.y} width={op.w} height={op.h} preserveAspectRatio="xMidYMid slice" />
    case 'qr': {
      const m = op.size / op.matrix.size
      const d = qrRuns(op.matrix)
        .map((r) => `M${op.x + r.x * m} ${op.y + r.y * m}h${r.w * m}v${m}h${-r.w * m}z`)
        .join('')
      return (
        <g shapeRendering="crispEdges">
          <path d={d} fill={COLORS.ink} />
          {crossGeometry(op.x, op.y, op.size).map((c, i) => (
            <rect key={i} x={c.x} y={c.y} width={c.w} height={c.h} fill={COLORS[c.fill]} />
          ))}
        </g>
      )
    }
  }
}

export const PageSvg = memo(function PageSvg({ page, label }: { page: Page; label: string }) {
  return (
    <svg
      viewBox={`0 0 ${A4.w} ${A4.h}`}
      width={`${A4.w}mm`}
      height={`${A4.h}mm`}
      role="img"
      aria-label={label}
      fontFamily={FONT}
      className="block h-auto w-full bg-white"
    >
      {page.ops.map((op, i) => (
        <OpEl key={i} op={op} />
      ))}
    </svg>
  )
})

/** Print output: exact A4 vector pages, rendered outside the app layout. */
export function PrintPages({ pages }: { pages: Page[] }) {
  return (
    <div className="root-print-only">
      {pages.map((p, i) => (
        <div key={i} className="root-print-page">
          <PageSvg page={p} label={`${i + 1}`} />
        </div>
      ))}
    </div>
  )
}
