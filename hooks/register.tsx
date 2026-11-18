import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { GraphMeta, GraphRef, GraphRow } from '../types'
import { layout } from './layout'
import type { Drawing } from './layout'
import { BADGE, graphWidth, pillSvg, ROW_H, rowSvg } from './svg'
import type { BadgeKind } from './svg'

const PANE = 'git-graph'
const TICK_MS = 3000
const MAX_COMMITS = 150
const SEP = '\x1f'
// hash, short hash, parents, refs, subject, author, unix time.
const FORMAT = ['%H', '%h', '%P', '%D', '%s', '%an', '%at'].join('%x1f')

// shape tags: bump when the stored value changes, an old one is then declined.
const rows = atom({ plugin: 'git-graph', key: 'rows' } as const, [], { shape: 'rows-4' })
const meta = atom({ plugin: 'git-graph', key: 'meta' } as const, { repo: '', at: 0 }, {
  shape: 'meta-1',
})
const requested = atom({ plugin: 'git-graph', key: 'requested' } as const, 0, {
  shape: 'requested-1',
})

const label = (ref: GraphRef) => `${ref.name}${ref.synced ? ' ✓' : ''}`

// "HEAD -> dev, origin/dev, tag: v1" becomes badges. The checked-out branch is the HEAD badge, and
// a local branch whose twin on the remote sits on the same commit shows once with a check mark.
const parseRefs = (raw: string, remotes: string[]): GraphRef[] => {
  const parts = raw.split(', ').filter(Boolean)
  const local = new Set<string>()
  let headBranch = ''
  for (const part of parts) {
    if (part.startsWith('HEAD -> ')) {
      headBranch = part.slice('HEAD -> '.length)
      local.add(headBranch)
    } else if (part !== 'HEAD' && !part.startsWith('tag: ') && !remotes.includes(part.split('/')[0] ?? '')) local.add(part)
  }
  const synced = new Set<string>()
  const refs: GraphRef[] = []
  for (const part of parts) {
    if (part === 'HEAD') {
      refs.push({ name: 'HEAD', kind: 'head' })
    } else if (part.startsWith('tag: ')) {
      refs.push({ name: part.slice('tag: '.length), kind: 'tag' })
    } else if (remotes.includes(part.split('/')[0] ?? '')) {
      const twin = part.slice(part.indexOf('/') + 1)
      if (twin === 'HEAD') continue
      if (local.has(twin)) synced.add(twin)
      else refs.push({ name: part, kind: 'remote' })
    }
  }
  for (const name of local) refs.push({ name, kind: name === headBranch ? 'head' : 'branch', synced: synced.has(name) })
  // HEAD first, then branches, remotes, tags.
  const order = { head: 0, branch: 1, remote: 2, tag: 3 }
  return refs.sort((a, b) => order[a.kind] - order[b.kind])
}

const parse = (stdout: string, remotes: string[]): GraphRow[] => {
  const commits = stdout
    .split('\n')
    .filter(Boolean)
    .map(line => {
      const [hash = '', short = '', parents = '', refs = '', subject = '', author = '', at = '0'] = line.split(SEP)
      return { hash, short, parents: parents.split(' ').filter(Boolean), refs, subject, author, at: Number(at) * 1000 }
    })
  const drawings = layout(commits)
  return commits.map((c, i) => ({
    lane: drawings[i] as Drawing,
    hash: c.short,
    refs: parseRefs(c.refs, remotes),
    subject: c.subject,
    author: c.author,
    at: c.at,
    merge: c.parents.length > 1,
    head: c.refs.startsWith('HEAD'),
  }))
}

const baseName = (path: string) => path.split('/').filter(Boolean).pop() ?? path

// Merge messages in plain words, other subjects stay as they are.
const plain = (subject: string) => {
  const pr = /^Merge pull request #(\d+) from [^/]+\/(.+)$/.exec(subject)
  if (pr) return `PR #${pr[1]} gemergt (${pr[2]})`
  const branch = /^Merge branch '(.+)' into (.+)$/.exec(subject)
  if (branch) return `Branch ${branch[1]} in ${branch[2]} gemergt`
  const remote = /^Merge remote-tracking branch '(.+)'/.exec(subject)
  if (remote) return `Stand von ${remote[1]} übernommen`
  return subject
}

const when = (ms: number) => {
  const d = new Date(ms)
  const sameYear = d.getFullYear() === new Date().getFullYear()
  return d.toLocaleString('de-DE', {
    day: '2-digit',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
    hour: '2-digit',
    minute: '2-digit',
  })
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'gitgraph', description: 'Open the commit graph pane and refresh it' })
    void $.ui.open({ id: PANE, title: 'Git Graph' })

    let lastKey = ''
    let handled = -1
    const tick = async () => {
      const want = await read($, requested)
      const cwd = await $.session.cwd()
      let result: GraphMeta & { list: GraphRow[] }
      // Read-only: `git log` and `git remote`. Draws again only when the output changed.
      try {
        const remote = await $.process.run(['git', 'remote'], { cwd, timeoutMs: 10000 })
        const remotes = remote.stdout.split('\n').filter(Boolean)
        const log = await $.process.run(
          ['git', 'log', '--all', '--topo-order', '--color=never', `--max-count=${MAX_COMMITS}`, `--format=${FORMAT}`],
          { cwd, timeoutMs: 10000 },
        )
        if (log.exitCode !== 0) {
          const text = log.stderr.trim()
          const error = /not a git repository/i.test(text)
            ? `Kein Git-Repo in ${cwd}`
            : /does not have any commits/i.test(text)
              ? 'Noch keine Commits'
              : text.slice(0, 160) || 'git log fehlgeschlagen'
          result = { repo: baseName(cwd), at: Date.now(), error, list: [] }
        } else {
          result = { repo: baseName(cwd), at: Date.now(), list: parse(log.stdout, remotes) }
        }
      } catch (err) {
        result = { repo: baseName(cwd), at: Date.now(), error: String((err as Error)?.message ?? err), list: [] }
      }
      const key = `${cwd}\n${result.error ?? ''}\n${JSON.stringify(result.list)}`
      if (key === lastKey && want === handled) return
      lastKey = key
      handled = want
      await update($, rows, () => result.list)
      await update($, meta, () => ({ repo: result.repo, at: result.at, error: result.error }))
    }
    // A throw outside the git calls would end the interval silently: show it in the pane instead.
    $.clock.every(TICK_MS, async () => {
      try {
        await tick()
      } catch (err) {
        const error = `Timer: ${String((err as Error)?.message ?? err)}`.slice(0, 200)
        $.ui.log(`git-graph: ${error}`)
        try {
          await update($, meta, () => ({ repo: '', at: Date.now(), error }))
        } catch {}
      }
    })
    return next(e)
  })

  on('command.run', { command: 'gitgraph' }, async $ => {
    await $.ui.open({ id: PANE, title: 'Git Graph' })
    await update($, requested, n => n + 1)
    return { text: 'Git Graph wird aktualisiert.' }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    // Svg is drawn on the desktop, editor and mobile surfaces only (resolve hands out a name for the
    // terminal too, which then draws nothing), so ask the surface. The terminal falls back to text.
    const { Box, Text, Button, Svg } = $.ui.resolve(e) as any
    const vector = e.surface !== 'terminal'
    const list = await read($, rows)
    const info = await read($, meta)
    // Narrow panes drop the author column first.
    const columns = (e as unknown as { props?: { bodyColumns?: number } }).props?.bodyColumns ?? 80
    const showAuthor = columns >= 72
    const lanes = Math.max(1, ...list.map(r => r.lane.width))
    const graphPx = graphWidth(lanes)
    const textWidth = list.reduce((n, r) => Math.max(n, r.lane.runs.reduce((m, run) => m + run.text.length, 0)), 0)
    const headSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${graphPx}" height="20" viewBox="0 0 ${graphPx} 20"><text x="2" y="14" font-size="12" fill="#9e9e9e" font-family="sans-serif">Verlauf</text></svg>`

    // A pill: rounded outline, text in the same color. A drawing as high as a row where the surface
    // has one, else a bordered Box.
    const pill = (kind: BadgeKind, text: string) => {
      if (vector) {
        const { source, width } = pillSvg(kind, text)
        return <Svg source={source} alt={`${kind === 'head' ? 'HEAD' : kind}: ${text}`} width={width} height={ROW_H} />
      }
      return (
        <Box flexShrink={0} borderStyle="round" borderColor={BADGE[kind]} paddingX={1}>
          <Text bold color={BADGE[kind]} wrap="truncate-end">
            {text}
          </Text>
        </Box>
      )
    }
    // The checked-out branch is two pills: HEAD, then its name.
    const badge = (ref: GraphRef) =>
      ref.kind === 'head' && ref.name !== 'HEAD' ? (
        <Box flexDirection="row" gap={1} flexShrink={0}>
          {pill('head', 'HEAD')}
          {pill('branch', label(ref))}
        </Box>
      ) : (
        pill(ref.kind, label(ref))
      )

    return (
      <Box flexDirection="column">
        <Box flexDirection="row" gap={1} marginBottom={1}>
          <Text bold>{info.repo || 'Git Graph'}</Text>
          {list.length > 0 && <Text dimColor>{list.length} Commits, neueste oben</Text>}
        </Box>
        {info.error && <Text color="red">{info.error}</Text>}
        {!info.error && list.length === 0 && <Text dimColor>Lade …</Text>}
        {list.length > 0 && (
          <Box flexDirection="row" gap={2} alignItems="center">
            {vector ? (
              <Svg source={headSvg} alt="Spalte Verlauf" width={graphPx} height={20} />
            ) : (
              <Box width={textWidth} flexShrink={0}>
                <Text dimColor>Verlauf</Text>
              </Box>
            )}
            <Box flexGrow={1}>
              <Text dimColor>Änderung</Text>
            </Box>
            <Box width={14}>
              <Text dimColor>Wann</Text>
            </Box>
            {showAuthor && (
              <Box width={14}>
                <Text dimColor>Wer</Text>
              </Box>
            )}
            <Box width={7}>
              <Text dimColor>ID</Text>
            </Box>
          </Box>
        )}
        {list.map(row => (
          <Box flexDirection="row" gap={2} alignItems="center">
            {vector ? (
              <Svg
                source={rowSvg(row.lane, lanes, row.head)}
                alt={row.head ? 'Commit, hier arbeitest du' : row.merge ? 'Zusammenführung' : 'Commit'}
                width={graphPx}
                height={ROW_H}
              />
            ) : (
              <Box width={textWidth} flexShrink={0} flexDirection="row">
                {row.lane.runs.map(run => (
                  <Text mono color={run.color}>
                    {run.text}
                  </Text>
                ))}
              </Box>
            )}
            <Box flexGrow={1} flexShrink={1} flexDirection="row" gap={1} overflow="hidden" alignItems="center">
              {row.refs.map(badge)}
              <Text bold={row.head} dimColor={row.merge} wrap="truncate-end">
                {plain(row.subject)}
              </Text>
            </Box>
            <Box width={14} flexShrink={0}>
              <Text dimColor wrap="truncate-end">
                {when(row.at)}
              </Text>
            </Box>
            {showAuthor && (
              <Box width={14} flexShrink={0}>
                <Text dimColor wrap="truncate-end">
                  {row.author}
                </Text>
              </Box>
            )}
            <Box width={7} flexShrink={0}>
              <Text dimColor mono>
                {row.hash}
              </Text>
            </Box>
          </Box>
        ))}
        {list.length > 0 && (
          <Box flexDirection="column" marginTop={1}>
            <Box flexDirection="row" gap={1}>
              <Text mono>● Änderung</Text>
              <Text mono>○ Zusammenführung (blasser)</Text>
              <Text mono>◎ HEAD</Text>
            </Box>
            <Box flexDirection="row" gap={1} alignItems="center">
              {pill('head', 'HEAD')}
              {pill('branch', 'main ✓')}
              <Text dimColor>hier arbeitest du, ✓ = steht auch auf GitHub</Text>
            </Box>
            <Box flexDirection="row" gap={1} alignItems="center">
              {pill('branch', 'dev')}
              <Text dimColor>anderer Branch</Text>
              {pill('remote', 'origin/x')}
              <Text dimColor>nur auf GitHub, noch nicht geholt</Text>
              {pill('tag', 'v1')}
              <Text dimColor>Version</Text>
            </Box>
          </Box>
        )}
        <Box marginTop={1}>
          <Button onPress={() => update($, requested, n => n + 1)}>Aktualisieren</Button>
        </Box>
      </Box>
    )
  })
}
