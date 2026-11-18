// Lane layout for the commit graph: no git drawing, our own, so the curves can be rounded.
// Input is the commits newest first (topological), output one drawing per commit.

export type Run = { text: string; color: string }
export type Commit = { hash: string; parents: string[] }

// What one row has to draw, in lanes (0 = leftmost). Text runs are the fallback for the terminal.
export type Drawing = {
  col: number
  merge: boolean
  // A line comes in from the commit above / leaves towards the parent below.
  above: boolean
  below: boolean
  // Lanes that run straight through this row.
  passing: number[]
  // Curves: a lane ending here ('join'), a lane starting here ('new'), a lane the merge parent already uses ('existing').
  links: { lane: number; kind: 'join' | 'new' | 'existing' }[]
  width: number
  runs: Run[]
}

export const LANE_COLORS = ['#4fc3f7', '#ffb74d', '#f06292', '#81c784', '#ba68c8', '#ffd54f']

export const colorOf = (lane: number) => LANE_COLORS[lane % LANE_COLORS.length] ?? '#4fc3f7'

const firstFree = (lanes: (string | null)[]) => {
  const k = lanes.indexOf(null)
  return k === -1 ? lanes.length : k
}

// A new branch lane goes to the right of the commit, so its curve opens to the right.
// Only a lane that was free before this row too, or a curve would land on a lane that ends here.
const firstFreeAfter = (lanes: (string | null)[], before: (string | null)[], from: number) => {
  for (let k = from + 1; k < lanes.length; k++) if (lanes[k] === null && !before[k]) return k
  return Math.max(lanes.length, before.length)
}

export const layout = (commits: Commit[]): Drawing[] => {
  const lanes: (string | null)[] = []
  const out: Drawing[] = []

  for (const c of commits) {
    const before = lanes.slice()
    const ends: number[] = []
    lanes.forEach((h, k) => {
      if (h === c.hash) ends.push(k)
    })
    // A commit nobody pointed at yet is a branch tip: it starts a lane.
    const above = ends.length > 0
    if (!above) {
      const k = firstFree(lanes)
      lanes[k] = c.hash
      ends.push(k)
    }
    const col = ends[0] as number
    const joins = ends.slice(1)

    lanes[col] = c.parents[0] ?? null
    for (const j of joins) lanes[j] = null

    const links = new Map<number, 'new' | 'existing'>()
    for (const p of c.parents.slice(1)) {
      const at = lanes.indexOf(p)
      if (at === col) continue
      if (at >= 0) {
        links.set(at, 'existing')
      } else {
        const slot = firstFreeAfter(lanes, before, col)
        lanes[slot] = p
        links.set(slot, 'new')
      }
    }
    const below = c.parents.length > 0
    while (lanes.length > 0 && lanes[lanes.length - 1] === null) lanes.pop()

    const involved = [col, ...joins, ...links.keys()]
    const lo = Math.min(...involved)
    const hi = Math.max(...involved)
    const width = Math.max(before.length, lanes.length, hi + 1)
    const merge = c.parents.length > 1

    const runs: Run[] = []
    const push = (text: string, color: string) => {
      const last = runs[runs.length - 1]
      if (last && last.color === color) last.text += text
      else runs.push({ text, color })
    }
    const passing: number[] = []
    for (let k = 0; k < width; k++) {
      const inside = k > lo && k < hi
      let glyph: string
      if (k === col) glyph = merge ? '○' : '●'
      else if (joins.includes(k)) glyph = '╯'
      else if (links.get(k) === 'new') glyph = '╮'
      else if (links.get(k) === 'existing') glyph = k > col ? '┤' : '├'
      else if (before[k]) glyph = inside ? '┼' : '│'
      else glyph = inside ? '─' : ' '
      if (before[k] && k !== col && !joins.includes(k)) passing.push(k)
      push(glyph, colorOf(k))
      // The piece between this lane and the next one: a line only inside the curve.
      const bridge = k >= lo && k < hi
      push(bridge ? '─' : ' ', bridge ? colorOf(hi) : colorOf(k))
    }
    // Trailing blanks would only widen the column.
    const tail = runs[runs.length - 1]
    if (tail) tail.text = tail.text.trimEnd()
    if (tail && tail.text === '') runs.pop()

    out.push({
      col,
      merge,
      above,
      below,
      passing,
      links: [...joins.map(lane => ({ lane, kind: 'join' as const })), ...[...links].map(([lane, kind]) => ({ lane, kind }))],
      width,
      runs,
    })
  }
  return out
}
