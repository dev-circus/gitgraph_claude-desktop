// What one row has to draw, in lanes (0 = leftmost); the same shape as `Drawing` in hooks/layout.ts.
// Written out here because this contract file must not import.
export type GraphLane = {
  col: number
  merge: boolean
  above: boolean
  below: boolean
  passing: number[]
  links: { lane: number; kind: 'join' | 'new' | 'existing' }[]
  width: number
  runs: { text: string; color: string }[]
}

export type GraphRef = {
  name: string
  kind: 'head' | 'branch' | 'remote' | 'tag'
  // A local branch whose twin on the remote sits on the same commit.
  synced?: boolean
}

// One commit: its drawing in the lanes and what the table shows.
export type GraphRow = {
  lane: GraphLane
  hash: string
  refs: GraphRef[]
  subject: string
  author: string
  at: number
  merge: boolean
  head: boolean
}

export type GraphMeta = { repo: string; at: number; error?: string }

declare module 'claude-code' {
  interface PluginState {
    'git-graph': {
      rows: Shaped<GraphRow[]>
      meta: Shaped<GraphMeta>
      requested: Shaped<number>
    }
  }
}
