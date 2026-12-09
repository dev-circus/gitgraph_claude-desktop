# git-graph

A Claude Code mod that puts the commit graph of your session's repo in a pane right beside the chat. You see branches, merges, HEAD and tags while you work, without switching to a terminal or a Git client.

## Features

- Commit graph as a table: colored lanes with rounded curves (`●` commit, `○` merge), then message, date, author and short hash, with a header row and a legend.
- Newest commit on top, last 150 commits of all branches.
- Badges: `HEAD` (where you work), green branch (`✓` = the remote has it on the same commit), red `origin/x` (only on the remote, not pulled yet), yellow tag.
- Merge commits are dimmed and read in plain words ("PR #31 gemergt (dev)").
- Narrow panes drop the author column.
- Read-only: it only runs `git log` and `git remote`, it never changes your repo.

## Requirements

- Claude Code 2.1.275 or later (desktop app, editor, mobile or terminal)
- Git

## Installation

In Claude Code:

```
/plugin install git-graph --marketplace dev-circus/gitgraph_claude-desktop
```

### From a local clone

```bash
git clone https://github.com/dev-circus/gitgraph_claude-desktop.git ~/Dev/gitgraph_claude-desktop
```

Try it for one session:

```bash
claude --plugin-dir ~/Dev/gitgraph_claude-desktop
```

Or load it in every session by adding the folder to `CLAUDE_CODE_PLUGIN_DIRS` in `~/.claude/settings.json` (separate several folders with `:`):

```json
{
  "env": {
    "CLAUDE_CODE_PLUGIN_DIRS": "~/Dev/gitgraph_claude-desktop"
  }
}
```

`claude plugin list` then shows `git-graph` as loaded.

## Usage

The pane opens beside the chat and follows the session's repo. It refreshes every 3 seconds but only redraws when the output changed. Force a refresh with `/gitgraph` or the button in the pane. Outside a Git repo the pane says so.

## How it works

The lane layout is our own (`hooks/layout.ts`), not git's `--graph` drawing. On desktop, editor and mobile each row is a small SVG (`hooks/svg.ts`) whose lines run from the top to the bottom edge, so the rows meet and the lanes read as one line; HEAD gets a ring. The terminal has no `Svg` element and falls back to text lanes. The pane itself is registered in `hooks/register.tsx`.

## Development

Run from the repo root:

```bash
claude plugin test .
```

```bash
claude plugin validate .
```

## Status

Built on Claude Code's mod interface, which is early access and may change between releases without notice.

## License

MIT, see [LICENSE](LICENSE).

---

© 2026 >devcircus_ · www.dev-circus.com · by Patrick B. Stang
