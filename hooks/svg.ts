// One row of the graph as a vector drawing: straight lines from the top to the bottom edge, so the
// rows meet and the lanes read as one line, rounded corners, a dot per commit.
import { colorOf } from './layout'
import type { Drawing } from './layout'

export const LANE_W = 12
export const ROW_H = 28

const DOT = 4
const HEAD_DOT = 5.5
const CORNER = 6
const STROKE = 2

// Room at the edges, so the HEAD halo of lane 0 is not cut off.
const PAD = 4

export const graphWidth = (lanes: number) => Math.max(1, lanes) * LANE_W + 2 * PAD

export const rowSvg = (d: Drawing, lanes: number, head: boolean): string => {
  const x = (k: number) => k * LANE_W + LANE_W / 2 + PAD
  const mid = ROW_H / 2
  const dot = head ? HEAD_DOT : DOT
  const parts: string[] = []
  const line = (path: string, lane: number) =>
    parts.push(`<path d="${path}" stroke="${colorOf(lane)}" stroke-width="${STROKE}" fill="none"/>`)

  for (const k of d.passing) line(`M${x(k)} 0V${ROW_H}`, k)
  if (d.above) line(`M${x(d.col)} 0V${mid - dot}`, d.col)
  if (d.below) line(`M${x(d.col)} ${mid + dot}V${ROW_H}`, d.col)

  for (const { lane, kind } of d.links) {
    const to = x(lane)
    const from = x(d.col)
    if (kind === 'join') {
      // The lane comes from above and bends into the commit.
      line(`M${to} 0V${mid - CORNER}Q${to} ${mid} ${to - CORNER} ${mid}H${from + dot}`, lane)
    } else if (lane > d.col) {
      // The merge parent's lane: out to the right, then down.
      line(`M${from + dot} ${mid}H${to - CORNER}Q${to} ${mid} ${to} ${mid + CORNER}V${ROW_H}`, lane)
    } else {
      line(`M${from - dot} ${mid}H${to + CORNER}Q${to} ${mid} ${to} ${mid + CORNER}V${ROW_H}`, lane)
    }
  }

  const color = colorOf(d.col)
  const ring = d.merge
    ? `<circle cx="${x(d.col)}" cy="${mid}" r="${dot - 1}" fill="none" stroke="${color}" stroke-width="${STROKE}"/>`
    : `<circle cx="${x(d.col)}" cy="${mid}" r="${dot}" fill="${color}"/>`
  // HEAD gets a halo, so "you are here" is the first thing the eye finds.
  const halo = head
    ? `<circle cx="${x(d.col)}" cy="${mid}" r="${dot + 2.5}" fill="none" stroke="${color}" stroke-opacity="0.45" stroke-width="2"/>`
    : ''
  parts.push(halo + ring)

  const w = graphWidth(lanes)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${ROW_H}" viewBox="0 0 ${w} ${ROW_H}">${parts.join('')}</svg>`
}

// Badge colors: an outline in the kind's color with the text in it, readable on light and dark.
export const BADGE = {
  head: '#1e88e5',
  branch: '#2e9e5b',
  remote: '#e57373',
  tag: '#f9a825',
} as const

export type BadgeKind = keyof typeof BADGE

const escapeXml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// A rounded pill as a vector drawing, as high as a row: a bordered Box would make its row taller than
// the lane drawing beside it and break the lines. The text width is estimated, a little generous.
export const pillSvg = (kind: BadgeKind, text: string): { source: string; width: number } => {
  const color = BADGE[kind]
  const width = Math.ceil(text.length * 7.2) + 20
  const h = 20
  const top = (ROW_H - h) / 2
  const source =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${ROW_H}" viewBox="0 0 ${width} ${ROW_H}">` +
    `<rect x="0.75" y="${top + 0.75}" width="${width - 1.5}" height="${h - 1.5}" rx="${(h - 1.5) / 2}" fill="none" stroke="${color}" stroke-width="1.5"/>` +
    `<text x="${width / 2}" y="${ROW_H / 2 + 4.3}" text-anchor="middle" font-size="12" font-weight="600" fill="${color}" ` +
    `font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif">${escapeXml(text)}</text></svg>`
  return { source, width }
}
