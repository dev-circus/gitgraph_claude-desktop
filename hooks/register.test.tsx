import { expect, test } from 'claude-code/testing'

const PANE = {
  plugin: 'git-graph',
  component: 'Pane',
  requestId: 'git-graph',
  props: {
    title: 'Git Graph',
    isFocused: false,
    bodyColumns: 80,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 30 },
    view: {},
  },
} as const

const ROWS = [
  {
    lane: {
      col: 0,
      merge: false,
      above: false,
      below: true,
      passing: [],
      links: [],
      width: 1,
      runs: [{ text: '●', color: '#4fc3f7' }],
    },
    hash: 'd91d804',
    refs: [
      { name: 'feature', kind: 'head', synced: true },
      { name: 'v1', kind: 'tag' },
    ],
    subject: 'chore(settings): register bama',
    author: 'Patrick',
    at: 1763480000000,
    merge: false,
    head: true,
  },
  {
    lane: {
      col: 0,
      merge: true,
      above: true,
      below: true,
      passing: [],
      links: [{ lane: 1, kind: 'new' }],
      width: 2,
      runs: [
        { text: '○', color: '#4fc3f7' },
        { text: '─╮', color: '#ffb74d' },
      ],
    },
    hash: '70b50ea',
    refs: [{ name: 'origin/main', kind: 'remote' }],
    subject: 'Merge pull request #31 from dev-circus/dev',
    author: 'Patrick',
    at: 1763400000000,
    merge: true,
    head: false,
  },
]

// Stands in for the engine's stored values, each under the shape tag the code names.
const stored = (key: string) => {
  if (key === 'rows') return { shape: 'rows-4', value: ROWS }
  if (key === 'meta') return { shape: 'meta-1', value: { repo: 'claude-config', at: 1 } }
  return { shape: 'requested-1', value: 0 }
}

test('the pane draws lanes, HEAD, branches, tags and subjects, on every surface', async ($, on) => {
  on('state.get', (_, e) => ({ value: { value: stored(e.key), version: 1 } }))

  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })

    expect((await ui.find({ type: 'Text', text: /claude-config/ }))?.text).toBe('claude-config')
    expect((await ui.find({ type: 'Text', text: /2 Commits/ }))?.text).toContain('2 Commits')
    if (surface === 'terminal') {
      // no vector element: a pill is a bordered Text
      expect((await ui.find({ type: 'Text', text: /^HEAD$/ }))?.text).toBe('HEAD')
      expect((await ui.find({ type: 'Text', text: /feature ✓/ }))?.text).toBe('feature ✓')
      expect((await ui.find({ type: 'Text', text: /origin\/main/ }))?.text).toBe('origin/main')
    } else {
      // pills and lanes are vector drawings (their markup is tested in svg.test.tsx)
      expect((await ui.find({ type: 'Svg' }))?.props.alt).toBe('Spalte Verlauf')
      expect(await ui.find({ type: 'Text', text: /^HEAD$/ })).toBeUndefined()
    }
    expect((await ui.find({ type: 'Text', text: /register bama/ }))?.text).toBe('chore(settings): register bama')
    // a merge reads in plain words
    expect((await ui.find({ type: 'Text', text: /PR #31 gemergt \(dev\)/ }))?.text).toBe('PR #31 gemergt (dev)')
    // the terminal has no vector element and draws the lanes as text
    if (surface === 'terminal') expect(await ui.find({ type: 'Text', text: /●/ })).toBeTruthy()
    await ui.unmount()
  }
})

test('a message stands in place of the graph when git says no', async ($, on) => {
  on('state.get', (_, e) => ({
    value: {
      value:
        e.key === 'meta'
          ? { shape: 'meta-1', value: { repo: 'scratch', at: 1, error: 'Kein Git-Repo in /tmp/scratch' } }
          : e.key === 'rows'
            ? { shape: 'rows-4', value: [] }
            : { shape: 'requested-1', value: 0 },
      version: 1,
    },
  }))

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })

  expect((await ui.find({ type: 'Text', text: /Kein Git-Repo/ }))?.text).toBe('Kein Git-Repo in /tmp/scratch')
  await ui.unmount()
})

test('a value an earlier version stored is declined', async ($, on) => {
  on('state.get', () => ({ value: { value: { shape: 'rows-3', value: [{ old: true }] }, version: 1 } }))

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })

  expect((await ui.find({ type: 'Text', text: /Lade/ }))?.text).toBe('Lade …')
  await ui.unmount()
})
