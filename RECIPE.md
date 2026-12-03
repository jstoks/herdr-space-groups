# Space Groups

A Spaces sidebar for the Herdr app that sorts your spaces into named, colored groups by the folder they work in. Each space gets a stable emoji icon from its group's pool, and each git worktree sits under its repo's space, so parallel work on one repo (an agent per branch) reads as one family. Under each name you see what its agent is doing or its branch, and on the right how long the agent has been working or waiting. Click an icon to pick another one, ask Claude for emoji that fit a description, or move the space to another group by hand.

![Space Groups](preview.png)

## What you see

Top to bottom, inside the sidebar block it replaces (the shipped `spaces` block in `main`), on the theme's `chrome` background at 13px:

- **Header**, 31px: "Spaces" in `dim` at 11.5px, then a sort button (a 12px sort icon, the current order's name, a 10px chevron, 22px tall, `hover` background), a 26px New group button (14px `folder-plus` icon) and a 26px `+` button.
- **Group header** per group, 26px, 16px above every header but the first: a 7px dot in the group's color (in a 15px hit area at the header's left edge), the name in capitals at 11px in `muted`, a 16px `x` while hovered (groups made in the UI only), the member count in `dim`, an 11px chevron. Groups come in the order the props list them, then those made in the UI, the catch-all group ("Other") last, unless dragged into another order. Empty groups are not drawn, except ones made in the UI, which show a 24px "Drag a space onto the heading" line in `dim`.
- **Group rail**: a 2px bar in the group's color at 50% opacity runs down the left of the group's rows, centered under the header's dot; rows sit 5px to its right.
- **Group colors**: a group's color is the one picked for it, else its `color` prop, else (groups made in the UI) the first of `#d9649a`, `#e05555`, `#e3814f`, `#e0b341`, `#3fae6a`, `#8a9a5b`, `#22a99a`, `#4fb3d9`, `#5b8def`, `#8b7cf6`, `#c062d4`, `#8c8c8c` no other group shows, starting at a hash of its name. The catch-all group is `dim` unless picked.
- **Space rows**, rounded 8px, 8px side padding, `selected` background on the shown space, `hover` on the others:
  - An 18px avatar, rounded 5px. With an icon: the emoji at 11px on a `raised` tile with a 1px border in the space's color. Without one: its initial, bold white at 10.5px, on the space's color. Space colors are balanced across `#22a99a`, `#e3814f`, `#5b8def`, `#8b7cf6`, `#3fae6a`, `#d9649a`, so no color repeats until all six are used.
  - The name in `foreground`, never narrower than 48px.
  - The status tail at 11px: `◐` while working, `●` when blocked or done, in the theme's `working`, `blocked` or `done` color, followed by the time in that state in `dim` (`now`, `4m`, `12h`, `3d`). Idle shows nothing.
  - A second line, 27px in, at 11.5px in `dim`: the agent's terminal title (status glyphs stripped) when there is one, else `repo · branch` with `↑2` in `ansi2` and `↓1` in `ansi1`. The repo is left out when the name already says it; `main` and `master` are left out.
  - Heights: 30px for one line, 42px for two, 28px for a worktree row.
- **Worktree rows** under their repo's main checkout, 22px in (5px beside a group rail, so the branch icon sits in the avatar column), with a 13px branch icon in place of the avatar, showing branch and ahead/behind. A space is a worktree when its folder is a linked `git worktree` of a repo another space has checked out; Herdr's own New worktree (space menu or `+` menu) makes exactly these, under `worktrees.directory`.
- **Agent worktree rows** under a space, 30px in (13px beside a group rail), 26px tall, at 12px: a 12px branch icon, what the agent is doing in `muted`, its branch in `dim` (left out when it only repeats the agent's id, as Claude Code's `worktree-agent-<id>` does), and `◐` with its age while it works. One row per `agent.worktree.<id>` label on the space's terminals, oldest first. Not drawn in the narrow rail.
- **Stale line**: spaces whose name starts with `stale · ` drop that prefix, draw at 55% opacity and fold under a 22px "Stale · N" line (35px in) at the end of their group.
- **Other machines**: once another machine is known (`hc machine ls`), rows are grouped by machine instead of by folder: a 26px header per machine with a monitor or server icon, a green or `dim` connection dot, a `+` for a new space there and a fold chevron.
- **Narrow rail**: when the layout node `sidebar` is under 160px wide, each space is a 32px cell with its number and a `●` (blocked or done) or `·` in its status color.

## How it behaves

- **Agent status**: working shows `◐` and the time since the turn started. Blocked and done show `●` and the time since the status changed. Idle shows nothing. Ages tick every 30 seconds.
- **Click** a row to show that space. **Right-click** opens the shipped space menu. **Drag** a row onto another row of the same machine to move it there; a 2px `accent` line shows where it will land.
- **Group headers** fold and unfold on click; the stale line opens and closes on click. Both are remembered per mod in `localStorage`.
- **New group**: the New group button opens a 280×120 popup with a name field; Enter adds the group, Esc closes it. "+ New" in the icon picker's group chips does the same and puts that space in the new group. Groups made this way are kept in `shared("space.madeGroups")` as `[{ name, color? }]`; a name already in props is not added again.
- **Into a group**: drag a space onto a group's header (it gets a `selected` background and an `accent` border while the space is over it), or drop it among another group's rows, to pin it there. "By folder" in the picker unpins it.
- **Reorder groups**: drag a group's header onto another; a 2px `accent` line shows where it will land and the dragged header dims to 50%. The order is kept in `shared("space.groupOrder")`, names first to last; groups not in it follow in their usual order.
- **Group color**: clicking a header's dot opens a 200×130 popup of the 12 colors (a check on the current one) and Default. A pick is kept in `shared("space.groupColors")` (name to `#rrggbb`) and wins over the `color` prop; Default removes it.
- **Remove a group**: the hovered `x` on a group made in the UI removes it, along with its color, its place in the order, and every space pinned to it (those go back to their folder's group).
- **Worktree spaces** take their main checkout's group, so they stay under it even when that space is pinned elsewhere.
- **Sort button** opens a 190×185 popup: Manual (made or dragged order), A–Z, Recent (latest agent activity first), and Clone (main, alt, alt-2, ... by the number in the clone label; 190×215) when `clones` is set, then a "Sort groups too" checkbox under a divider. It orders each group, or each machine's spaces when there are no groups; a worktree space stays under its repo's space. With the box checked, A–Z also orders the groups by name and Recent by their latest space, the catch-all group last; under Manual and Clone the box is greyed out and groups keep their own order. The choices are shared by every copy (`shared("spaces.sort")`, `shared("spaces.sortGroups")`).
- **Dragging in a sorted list**: a drop (a space onto a row, or a group's header) first makes what's shown the manual order (spaces, and groups when they're sorted), then applies the move and switches to Manual. Drop lines go by shown position.
- **Avatar click** opens the icon picker, a 300×520 popup:
  - A text field. Type a description and press Enter: it asks Claude (`claude -p --model haiku`) for 12 emoji and shows them under "Generated".
  - 🎲 Random picks from every pool; Auto removes the chosen icon.
  - Group chips: "By folder" plus every group. Picking one pins the space to that group and keeps the popup open.
  - Every group's icon pool, one grid each. Clicking an icon sets it and closes the popup. Esc closes it.
- **Grouping**: a space joins the group picked for it in the icon picker or by dragging, else the first group listing its exact name in `spaces`, else the first group whose `match` substring appears in the space's current folder, the folder it was made in, or its name. Otherwise it joins the catch-all group.
- **Current folder**: a terminal labeled `work.folder=<path>` (`hc label t3 work.folder=~/src/app--alt`) puts its space there, for agents that start in one checkout and work in another. Otherwise it is the first terminal's live folder.
- **Agent worktrees**: a terminal labeled `agent.worktree.<id>={"path": ..., "title": ..., "status": "working", "at": <ms>}` has a sub-agent working in a checkout of its own. Its branch and ahead/behind are looked up like a space's. Click the row to focus that terminal's pane; hover shows the path. Any tool can write these labels; `hooks/claude-worktrees.sh` does it for Claude Code (see Built from).
- **Icons**: a picked icon wins, then a leading emoji in the space's name, then one from the group's pool, chosen by a hash of the space id and skipping icons another space in the group already shows. An empty `icons` pool shows initials.
- **Git**: looked up when a space appears or moves folder, when a command or agent turn ends in that repo, when a machine reconnects, on any change in a local repo's git folder, and every 60 seconds for repos in view while the window is in front.
- **Clones** (optional `clones` prop, `[[pattern, label], ...]`): a repo whose name matches a pattern is a clone. Its row shows the label (`"alt-$1"` fills in the match) as a badge in the group's color, and its branch under the name instead of the agent's title. Without the prop nothing changes.
- **Port chip** (optional `"phoenix_port": true`): each checkout's Phoenix dev server port, the last `Web.Endpoint` `http: [port: N]` in `config/dev.secret.exs`, else in `config/dev.exs`, shows as `:4004` before the status. Clicking it on a local space opens `http://localhost:4004`. Off by default, so other repos never get their config files read.
- **Next / previous space**: the commands `space-groups.next` and `space-groups.prev` select the space below or above the active one, in the order the list draws them, wrapping around. `keys.json` here binds them to `ctrl-cmd-down` / `ctrl-cmd-up`; merge it into your own.
- **Worktree order**: the mod moves worktree spaces right after their main checkout with `space.move`, so the order is kept in Herdr's own layout too.

## Built from

- Two mods: `mods/space-groups` (the sidebar, `main.js` plus `groups.js` and `sort.svg`) and `mods/space-icon` (the picker popup). Both have `"place": "none"`, so nothing appears until a layout uses them.
- `space-groups` is a copy of Herdr's shipped `spaces` mod (0.1.18) with grouping, icons, notes, ages, stale folding and sorting added. Worktree nesting comes from the shipped mod. The sort popup is the same mod opened with `props: { sortMenu: true }`.
- Use it in a copy of `main` (`layout.clone`), replacing the `spaces` block's content:

  ```sh
  herdr-app do layout.clone '{"name":"main","as":"my-main"}'
  ```

  Then in `layouts/my-main.json`:

  ```json
  { "id": "spaces", "type": "block", "content": { "mod": "space-groups", "props": {
      "groups": [
        { "name": "Work", "match": ["/src/acme"], "color": "#fcd34d", "icons": ["⚡", "🚀", "🧪"] },
        { "name": "Personal", "match": ["/.config/", "/dotfiles"], "spaces": ["Notes"], "color": "#a78bfa" }
      ],
      "other": "Other",
      "stale_prefix": "stale · ",
      "clones": [["^myapp--alt--(\\d+)$", "alt-$1"], ["^myapp--alt$", "alt"], ["^myapp$", "main"]],
      "phoenix_port": true
  } } }
  ```

  Every prop is optional. `icons` at the top level is the pool for the catch-all group and for groups without their own (`[]` shows initials).
- Herdr functions: `spaces`, `machines`, `panes`, `terminals`, `run`, `openOverlay`, `closeOverlay`, `exec`, `hc`, `readTextFile`, `nextCommand`, `theme`, `shared`, `setShared`, `watchFolder`, `window`, `layout`, `props`.
- Commands: `space.select`, `space.move`, `space.new`, `app.settings`.
- Shared state: `space.colors`, `space.icons`, `space.groups`, `space.madeGroups`, `space.groupOrder`, `space.groupColors`, `spaces.sort`, `spaces.sortGroups`, and `space.avatars`: every space's avatar as the list draws it, `{ [space id]: { icon, initial, fill } }` (`icon` null when it shows its initial; `fill` a hex color), written only when it changes. Other mods read it to draw the same avatars; `agent-inbox` does.
- Shipped pieces it uses: the `menu` mod (right-click), the `machine-add` dialog (logout warning), and icons from `mods/workspace-chrome/` (`chevron-down`, `chevron-right`, `plus`, `folder-plus`, `x`, `check`, `branch`, `server`, `monitor`).
- Programs: `git` in every space's folder (locally or on the space's machine), `hc machine ls --json` every 15 seconds, and `/bin/sh` to run `claude` from the icon picker.

- Optional Claude Code hook, `hooks/claude-worktrees.sh` (needs `hc` and `jq`; does nothing outside a Herdr terminal). It labels sub-agents started with `isolation: "worktree"` (`SubagentStart` gives the agent id and its worktree as `cwd`; `SubagentStop` removes the label), sets `work.folder` after `EnterWorktree` and clears it after `ExitWorktree`, and clears stale labels on `SessionStart`. Titles come from the `Agent` call's `description`, queued at `PreToolUse` and paired by agent type. Wire it into `~/.claude/settings.json` for `PreToolUse` (matcher `Agent|Task`), `PostToolUse` (matcher `EnterWorktree|ExitWorktree`), `SubagentStart`, `SubagentStop` and `SessionStart`:

  ```json
  { "type": "command", "command": "~/.claude/hooks/claude-worktrees.sh", "timeout": 5 }
  ```

## Watch out

- Agent worktree rows only know what the labels say: a sub-agent waiting on a permission prompt still shows `◐`, and worktrees made before the hook was wired in (or by a session that was killed) never show. A sub-agent that changed nothing has its worktree removed when it stops, so its row goes with it.
- It runs programs: `git` for every space, `hc` for machines, `claude -p` when you ask the picker for emoji, and the system's URL opener (`open`, `xdg-open` or `start`) when you click a port chip. With `phoenix_port` it reads `config/dev.secret.exs` and `config/dev.exs` in each checkout. The picker sends your description to Anthropic through your own Claude Code login. Without `claude` on the machine, only Generate fails; everything else works.
- Herdr's PATH often misses version managers, so the picker looks for `claude` in `/usr/local/bin`, `/opt/homebrew/bin`, `~/.asdf/installs/nodejs/*/bin` and `~/.local/bin`. Add your own location to `FIND_CLAUDE` in `mods/space-icon/main.js` if it lives elsewhere.
- Folder groups only show while every space is on this computer. Once another machine is known, the list groups by machine, as the shipped mod does.
- The rail reads the width of the layout node with id `sidebar`. A layout without that id never shows the rail.
- `match` is a plain substring test, not a glob. `"/src/acme"` also matches `/src/acme-docs`.
- Git lookups run at most 6 places at once; a few hundred spaces otherwise run out of open files when Herdr starts from the Dock.
- `herdr-app check` passes but warns that the mod called `hc` and that timers were stranded on reload. Both are expected.

## Done when

- `herdr-app check mods/space-groups` and `herdr-app check mods/space-icon` both pass.
- With two groups in props, spaces whose folders match each `match` show under the right colored header, and the rest under "Other".
- Each space keeps the same icon after a restart and after a rename.
- A space made with New worktree shows under its repo's row with a branch icon, its branch and ahead/behind are right, and a second worktree of the same repo lines up under it with `├─` / `└─` order.
- An agent that is working shows `◐` with a growing age; one that finishes while you look elsewhere shows `●` in the `done` color.
- Renaming a space to `stale · Something` dims it and folds it under "Stale · 1".
- The sort popup reorders rows within each group (or within each machine without groups), worktree rows move with their repo's space, and the choice survives a restart. With "Sort groups too" checked, A–Z and Recent order the groups as well; Manual brings back the saved order of both; dragging in a sorted list keeps what was shown, applies the drop and switches to Manual.
- Clicking an avatar opens the picker; picking an icon changes it; picking a group chip moves the space.
- The New group button adds a group that shows as an empty header; dragging a space onto it moves the space there, and the group survives a restart.
- Dragging a group's header above another reorders the groups; clicking its dot and a swatch recolors its dot and rail; removing a made group returns its spaces to their folder groups.
- With `clones` set, a clone checkout's row shows its label badge, and the sort popup offers Clone; without it, neither appears.
- With `"phoenix_port": true`, a Phoenix checkout's row shows its dev port, and clicking it opens the browser there.
- `space-groups.next` from a key moves to the space below in the drawn order and wraps at the end.
- With the hook wired in, an agent launching two sub-agents with `isolation: "worktree"` shows two rows under its space with their descriptions and `◐`; they go when the sub-agents finish.
- After `EnterWorktree`, the space's branch is the worktree's; after `ExitWorktree`, it is back.
- Narrowing the sidebar under 160px shows numbered rail cells.
- `shared("space.avatars")` has an entry for every space, and picking a new icon in the picker updates it.

