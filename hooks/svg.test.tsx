import { expect, test } from 'claude-code/testing'

import { layout } from './layout'
import { graphWidth, pillSvg, ROW_H, rowSvg } from './svg'

const rows = layout([
  { hash: 'c', parents: ['b'] },
  { hash: 'b', parents: ['a'] },
  { hash: 'a', parents: [] },
])

test('a commit in the middle of a straight history has a line above and below its dot', async () => {
  const svg = rowSvg(rows[1]!, 1, false)
  // the line reaches the top edge and the bottom edge, so the rows meet
  expect(svg).toContain('M10 0V')
  expect(svg).toContain(`V${ROW_H}`)
  expect(svg).toContain('<circle')
  expect(svg).toContain(`width="${graphWidth(1)}"`)
})

test('the newest commit has no line above, the oldest none below', async () => {
  expect(rowSvg(rows[0]!, 1, false)).not.toContain('M10 0V')
  expect(rowSvg(rows[2]!, 1, false)).not.toContain(`V${ROW_H}`)
})

test('HEAD gets a halo and a merge a ring', async () => {
  const merge = layout([
    { hash: 'M', parents: ['A', 'B'] },
    { hash: 'B', parents: [] },
    { hash: 'A', parents: [] },
  ])[0]!
  expect(rowSvg(merge, 2, true)).toContain('stroke-opacity')
  expect(rowSvg(merge, 2, false)).toContain('fill="none" stroke=')
})

test('a pill is a rounded outline as high as a row, so the lane lines are not broken', async () => {
  const { source, width } = pillSvg('head', 'HEAD')
  expect(source).toContain('rx=')
  expect(source).toContain(`height="${ROW_H}"`)
  expect(source).toContain('>HEAD</text>')
  expect(width).toBeGreaterThan(30)
})

test('a branch name with markup characters is escaped', async () => {
  expect(pillSvg('branch', 'a<b&c').source).toContain('a&lt;b&amp;c')
})
