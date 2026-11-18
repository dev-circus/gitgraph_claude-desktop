import { expect, test } from 'claude-code/testing'

import { layout } from './layout'

const text = (rows: ReturnType<typeof layout>) => rows.map(d => d.runs.map(r => r.text).join(''))

test('a straight history is one lane of dots', async () => {
  const rows = layout([
    { hash: 'c', parents: ['b'] },
    { hash: 'b', parents: ['a'] },
    { hash: 'a', parents: [] },
  ])
  expect(text(rows)).toEqual(['●', '●', '●'])
})

test('a merge opens a lane to the right and closes it again', async () => {
  const rows = layout([
    { hash: 'M', parents: ['A1', 'B1'] },
    { hash: 'B1', parents: ['A0'] },
    { hash: 'A1', parents: ['A0'] },
    { hash: 'A0', parents: [] },
  ])
  expect(text(rows)).toEqual(['○─╮', '│ ●', '● │', '●─╯'])
})

test('lanes get one color each, the curve takes the color of the lane it leads to', async () => {
  const rows = layout([
    { hash: 'M', parents: ['A', 'B'] },
    { hash: 'B', parents: [] },
    { hash: 'A', parents: [] },
  ])
  const first = rows[0]?.runs ?? []
  expect(first.length).toBe(2)
  expect(first[0]?.color).not.toBe(first[1]?.color)
})

test('each row says what the vector drawing needs: lines above and below, curves, passing lanes', async () => {
  const rows = layout([
    { hash: 'M', parents: ['A1', 'B1'] },
    { hash: 'B1', parents: ['A0'] },
    { hash: 'A1', parents: ['A0'] },
    { hash: 'A0', parents: [] },
  ])
  // the newest commit has nothing above it
  expect(rows[0]).toMatchObject({ col: 0, above: false, below: true, merge: true, links: [{ lane: 1, kind: 'new' }] })
  // lane 0 runs past the commit in lane 1
  expect(rows[1]).toMatchObject({ col: 1, above: true, passing: [0] })
  // the oldest commit closes lane 1 and has nothing below
  expect(rows[3]).toMatchObject({ col: 0, above: true, below: false, links: [{ lane: 1, kind: 'join' }] })
})
