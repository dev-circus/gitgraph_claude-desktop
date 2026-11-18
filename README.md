# git-graph

Pane beside the chat that shows the commit graph of the session's repo as a table: colored lanes with rounded curves (`●` commit, `○` merge), then message, date, author and short hash, with a header row and a legend. Newest commit on top, last 150 commits of all branches. Read-only (`git log`, `git remote`).

- Badges: `HEAD` (where you work), green branch (`✓` = the remote has it on the same commit), red `origin/x` (only on the remote, not pulled yet), yellow tag.
- Merge commits are dimmed and read in plain words ("PR #31 gemergt (dev)").
- Narrow panes drop the author column.

Lane layout is our own (`hooks/layout.ts`), not git's `--graph` drawing. On desktop, editor and mobile each row is a small SVG (`hooks/svg.ts`) whose lines run from the top to the bottom edge, so the rows meet and the lanes read as one line; HEAD gets a ring. The terminal has no `Svg` element and falls back to text lanes.

Refreshes every 3 seconds, but draws again only when the output changed. Force it with `/gitgraph` or the button. Outside a Git repo the pane says so.

Tests: `claude plugin test mods/git-graph`. Check: `claude plugin validate mods/git-graph`.

## Status

Built on Claude Code's mod interface, which is early access and may change between releases without notice.

## License

MIT, see [LICENSE](LICENSE).
