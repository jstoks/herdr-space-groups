// Folder groups and generated icons for the spaces list.
//
// Configured through the layout block's props, all optional:
//   groups: [{ name, match?: ["/src/my_repo", ...], spaces?: ["Exact space name"], color?, icons?: ["🦊", ...] }]
//   other:  name of the group for spaces no group matches (default "Other")
//   icons:  pool for "other" spaces and groups without their own; [] shows initials
//   clones: [[pattern, label], ...] repos that are clones: the row shows the label ("alt-$1")
//          as a badge in the group's color, and only the branch under the name; adds a Clone sort
//   phoenix_port: true shows each checkout's Phoenix dev server port (config/dev.secret.exs,
//          else config/dev.exs) as a chip that opens it in the browser
//   stale_prefix: a name starting with it is stale (default "stale · "): dimmed, folded
//          under its group's "Stale" line
//
// A terminal labeled `work.folder=<path>` (`hc label <t> work.folder=<path>`) puts its
// space in that folder: its group, repo and branch come from there instead of the
// terminal's own folder. Agents that work in another checkout than they started in set it.
//
// A terminal labeled `agent.worktree.<id>={"path": ..., "title": ..., "status": ..., "at": ms}`
// has a sub-agent working in a checkout of its own: it shows as a row under the space, with
// that checkout's branch. hooks/claude-worktrees.sh writes these for Claude Code.
//
// A space joins the group picked for it in the icon picker (shared("space.groups")),
// else the first group listing its name in `spaces`, else the first with a `match`
// substring in its live folder, the folder it was made in, or its name. Icons chosen in
// the picker are kept in shared("space.icons") and beat generated ones.

import { div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { props, shared, setShared, openOverlay, closeOverlay, terminals } from "herdr";

const DEFAULT_ICONS = [
  "🦊", "🐙", "🦉", "🐸", "🐢", "🦔", "🦦", "🐧", "🐳", "🦈", "🐝", "🦋", "🐉", "🦄", "🐺", "🦁",
  "🌵", "🍄", "🪴", "🌻", "🌊", "🌙", "⭐", "☀️", "⛰️", "🏝️", "🧊", "🔥", "⚡", "🌈", "🪐", "☄️",
  "🚀", "🛸", "🛰️", "🔭", "🧪", "🧬", "🧲", "🔮", "🧩", "🎲", "🎯", "🎨", "🎸", "🎧", "📚", "💎",
];

export function config() {
  const p = props() ?? {};
  const groups = (p.groups ?? []).filter((g) => g?.name);
  const other = p.other ?? "Other";
  const icons = p.icons ?? DEFAULT_ICONS;
  return {
    groups, other, icons,
    poolOf: (name) => groups.find((g) => g.name === name)?.icons ?? icons,
    clones: Array.isArray(p.clones) ? p.clones : [],
    phoenixPort: p.phoenix_port === true,
    stalePrefix: p.stale_prefix ?? "stale · ",
  };
}

// Terminal address -> its work.folder label, and -> its agent worktrees, read once per
// look (each read copies every terminal).
let work = {};
let agentWork = {};
const AGENT_WORKTREE = "agent.worktree.";
export function readWork() {
  const next = {}, agents = {};
  for (const t of terminals()) {
    const labels = t.labels ?? {};
    if (labels["work.folder"]) next[t.address] = labels["work.folder"];
    for (const [key, value] of Object.entries(labels)) {
      if (!key.startsWith(AGENT_WORKTREE) || !value) continue;
      let v;
      try { v = JSON.parse(value); } catch { continue; }
      if (!v || typeof v.path !== "string" || !v.path) continue;
      (agents[t.address] ??= []).push({
        id: key.slice(AGENT_WORKTREE.length), terminal: t.address, path: v.path,
        title: typeof v.title === "string" ? v.title : "", status: typeof v.status === "string" ? v.status : "working",
        at: Number.isFinite(v.at) ? v.at : 0,
      });
    }
  }
  work = next;
  agentWork = agents;
}

// The agent worktrees labeled on a space's panes' terminals (`agent.worktree.<id>` =
// {"path", "title"?, "status"?, "at"?}), oldest first: sub-agents working in a checkout of their own.
export function agentWorktrees(panes) {
  const seen = new Set(), out = [];
  for (const p of panes) {
    if (!p.terminal || seen.has(p.terminal)) continue;
    seen.add(p.terminal);
    out.push(...(agentWork[p.terminal] ?? []));
  }
  return out.sort((a, b) => a.at - b.at);
}

// An agent worktree's status and age, like a space's statusTail.
export function agentTail(a, t) {
  const color = t[a.status] ?? t.unknown;
  return h_flex().flex_none().gap(4).items_center().text_size(11).text_color(color)
    .when(a.status !== "idle", (el) => el.child(div().child(a.status === "working" ? "◐" : "●")))
    .when(a.at > 0, (el) => el.child(div().text_color(t.dim).child(age(Date.now() - a.at))));
}

// The first labeled work folder among a space's panes, or null.
export function workFolder(panes) {
  for (const p of panes) if (p.terminal && work[p.terminal]) return work[p.terminal];
  return null;
}

// What a space's agent says it's doing (its terminal title, status glyph dropped), for
// spaces with no work folder label. Null when it has no agent or no telling title.
export function agentNote(panes) {
  if (workFolder(panes)) return null;
  const lead = panes.find((p) => p.program?.agent && p.title);
  const title = (lead?.title ?? "").replace(/^[^\p{L}\p{N}]+/u, "").trim();
  return title && title !== lead.program?.name && title !== lead.terminal ? title : null;
}

// A repo's clone label, or null when it isn't a clone.
export function cloneLabel(name, cfg) {
  for (const [pattern, to] of cfg.clones) {
    try {
      const re = new RegExp(pattern);
      if (re.test(name)) return name.replace(re, to);
    } catch {}
  }
  return null;
}

export function cloneBadge(label, color, t) {
  return div().flex_none().px(5).h(16).rounded(4).border_1().border_color(color + "99").bg(color + "1f")
    .text_size(10.5).font_semibold().text_color(color).flex().items_center().child(label);
}

export function staleName(name, cfg) {
  const stale = Boolean(cfg.stalePrefix) && name.startsWith(cfg.stalePrefix);
  return { stale, name: stale ? name.slice(cfg.stalePrefix.length) || name : name };
}

function age(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 172800) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

// The space's agent status and how long it has held it: working since its turn
// started, blocked or done since it last changed. Idle shows nothing.
export function statusTail(w, t) {
  const tabs = w.tabs ?? [];
  const since = w.status === "working"
    ? Math.min(...tabs.map((c) => c.working_since ?? Infinity))
    : Math.max(...tabs.map((c) => (c.status === w.status ? c.changed_at ?? 0 : 0)));
  const shown = w.status && w.status !== "idle";
  const color = t[w.status] ?? t.unknown;
  return h_flex().flex_none().gap(4).items_center().text_size(11).text_color(color)
    .when(Boolean(shown), (el) => el
      .child(div().child(w.status === "working" ? "◐" : "●"))
      .when(Number.isFinite(since) && since > 0, (el) => el.child(div().text_color(t.dim).child(age(Date.now() - since)))));
}

// Space id -> group name. `place(space)` is where the space's terminal is now.
export function classify(spaces, cfg, place) {
  const pinned = shared("space.groups") ?? {};
  const known = new Set([...cfg.groups.map((g) => g.name), cfg.other]);
  const out = new Map();
  for (const s of spaces) {
    let name = known.has(pinned[s.id]) ? pinned[s.id] : cfg.groups.find((g) => (g.spaces ?? []).includes(s.name))?.name;
    if (name) { out.set(s.id, name); continue; }
    name = cfg.other;
    for (const text of [place(s) ?? "", s.folder ?? "", s.name ?? ""]) {
      const g = cfg.groups.find((g) => (g.match ?? []).some((m) => m && text.includes(m)));
      if (g) { name = g.name; break; }
    }
    out.set(s.id, name);
  }
  return out;
}

// A stable index for an id, so a space keeps its icon across restarts and renames.
function hash(id) {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return h >>> 0;
}

// Space id -> icon: a picked one, else the name's leading emoji, else a pool icon no
// other space in its group shows (repeats only once the pool runs out). No entry: use initials.
export function assignIcons(spaces, groupOf, cfg, leadingEmoji) {
  const chosen = shared("space.icons") ?? {};
  const own = (s) => chosen[s.id] ?? leadingEmoji(s.name);
  const out = new Map();
  const byGroup = new Map();
  for (const s of spaces) {
    const name = groupOf.get(s.id);
    byGroup.set(name, [...(byGroup.get(name) ?? []), s]);
  }
  for (const [name, members] of byGroup) {
    const pool = cfg.poolOf(name);
    const used = new Set(members.map(own).filter(Boolean));
    for (const s of members) {
      const icon = own(s);
      if (icon) { out.set(s.id, icon); continue; }
      if (!pool.length) continue;
      let at = hash(s.id) % pool.length;
      for (let n = 0; n < pool.length && used.has(pool[at]); n++) at = (at + 1) % pool.length;
      used.add(pool[at]);
      out.set(s.id, pool[at]);
    }
  }
  return out;
}

// Drops picked icons and groups of spaces that are gone.
export function prunePicks(ids) {
  for (const key of ["space.icons", "space.groups"]) {
    const picks = shared(key) ?? {};
    const kept = Object.fromEntries(Object.entries(picks).filter(([id]) => ids.has(id)));
    if (Object.keys(kept).length !== Object.keys(picks).length) setShared(key, kept);
  }
}

let folded = null;
const loadFolded = () => {
  if (folded) return folded;
  try { folded = new Set(JSON.parse(localStorage.getItem("groups.folded") ?? "[]")); } catch { folded = new Set(); }
  return folded;
};
// How each group's spaces are ordered, kept in shared("spaces.sort"): the order they
// were made or dragged in, by name, by latest agent activity, or by clone number (only
// with `clones` set).
const SORTS = [
  { id: "manual", label: "Manual" },
  { id: "name", label: "A–Z" },
  { id: "recent", label: "Recent" },
  { id: "clone", label: "Clone" },
];
const sortsFor = (clones) => SORTS.filter((m) => clones || m.id !== "clone");
const sortMode = (clones) => sortsFor(clones).find((m) => m.id === shared("spaces.sort")) ?? SORTS[0];

// The button by the Spaces heading: the sort icon and the current order; opens the menu.
export function sortButton(t, cfg) {
  const clones = cfg.clones.length > 0;
  return h_flex().id("space-sort").px(6).h(22).mr(2).gap(4).items_center().rounded(5).text_size(11).cursor_pointer()
    .hover((s) => s.bg(t.hover).text_color(t.foreground))
    .tooltip("Sort spaces")
    .on_click(() => openOverlay({ mod: "space-groups", kind: "popup", width: 190, height: clones ? 170 : 140, props: { sortMenu: true, clones } }))
    .child(svg("mods/space-groups/sort.svg").size(12).flex_none())
    .child(sortMode(clones).label)
    .child(svg("mods/workspace-chrome/chevron-down.svg").size(10).flex_none());
}

// The popup the button opens: one line per order, a check on the current one.
// Opened with props { sortMenu: true, clones }.
export function sortMenu(t) {
  const clones = Boolean(props()?.clones);
  const on = sortMode(clones).id;
  return v_flex().w_full().p(5).bg(t.popover).text_size(12.8)
    .child(div().px(8).pt(4).pb(6).text_size(11).text_color(t.dim).child("Sort spaces"))
    .children(sortsFor(clones).map((m) => h_flex().id(`sort-${m.id}`).h(31).px(8).gap(9).rounded(7).items_center()
      .text_color(t.foreground).cursor_pointer().hover((el) => el.bg(t.hover))
      .on_click(() => {
        setShared("spaces.sort", m.id);
        closeOverlay(props().overlay);
      })
      .child(div().flex_1().child(m.label))
      .when(m.id === on, (el) => el.child(svg("mods/workspace-chrome/check.svg").size(14).flex_none()))));
}

const recent = (w) => Math.max(0, ...(w.tabs ?? []).map((c) => Math.max(c.changed_at ?? 0, c.working_since ?? 0)));
// main is 0, alt 1, alt-N N; a space outside a clone sorts after every clone.
const cloneNumber = (r, cfg) => {
  const label = r.g ? cloneLabel(r.g.name, cfg) : null;
  if (label == null) return Infinity;
  const n = label.match(/\d+/);
  return n ? Number(n[0]) : label === "main" ? 0 : 1;
};

// Rows in the chosen order. A space's worktree rows (`tree`) stay right under it.
export function sortRows(rows, cfg) {
  const mode = sortMode(cfg.clones.length > 0).id;
  if (mode === "manual") return rows;
  const units = [];
  for (const r of rows) {
    if (r.tree && units.length) units.at(-1).push(r);
    else units.push([r]);
  }
  const plain = (r) => staleName(r.w.name, cfg).name;
  const byName = (a, b) => plain(a[0]).localeCompare(plain(b[0]), undefined, { sensitivity: "base", numeric: true });
  if (mode === "name") units.sort(byName);
  if (mode === "recent") units.sort((a, b) => recent(b[0].w) - recent(a[0].w) || byName(a, b));
  if (mode === "clone") units.sort((a, b) => cloneNumber(a[0], cfg) - cloneNumber(b[0], cfg) || byName(a, b));
  return units.flat();
}

// Groups whose stale spaces are shown (folded by default).
let staleOpen = null;
const loadStaleOpen = () => {
  if (staleOpen) return staleOpen;
  try { staleOpen = new Set(JSON.parse(localStorage.getItem("groups.staleOpen") ?? "[]")); } catch { staleOpen = new Set(); }
  return staleOpen;
};

// The rows under a foldable header per group, in config order with the "other" group last.
// Returns the list's children and the index of the active space's row among them (-1 if hidden).
export function groupedRows(rows, groupOf, cfg, draw, t) {
  const shut = loadFolded();
  const names = [...cfg.groups.map((g) => g.name), cfg.other];
  const items = [];
  let activeAt = -1;
  for (const name of names) {
    const members = sortRows(rows.filter((r) => groupOf.get(r.w.id) === name), cfg);
    if (!members.length) continue;
    const isShut = shut.has(name);
    const color = cfg.groups.find((g) => g.name === name)?.color ?? t.dim;
    items.push(h_flex().id(`group-${name}`).h(26).mt(items.length ? 6 : 0).flex_none().px(8).gap(7).items_center()
      .text_size(11).text_color(t.muted).cursor_pointer().rounded(6).hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => {
        isShut ? shut.delete(name) : shut.add(name);
        localStorage.setItem("groups.folded", JSON.stringify([...shut]));
        cx.notify();
      })
      .child(div().size(7).rounded(4).flex_none().bg(color))
      .child(div().flex_1().truncate().child(name.toUpperCase()))
      .child(div().flex_none().text_color(t.dim).child(String(members.length)))
      .child(svg(`mods/workspace-chrome/chevron-${isShut ? "right" : "down"}.svg`).size(11).flex_none()));
    if (isShut) continue;
    const live = members.filter((r) => !staleName(r.w.name, cfg).stale);
    const stale = members.filter((r) => staleName(r.w.name, cfg).stale);
    const first = live.findIndex((r) => r.w.active);
    if (first >= 0) activeAt = items.length + first;
    items.push(...live.map(draw));
    if (!stale.length) continue;
    const open = loadStaleOpen();
    const isOpen = open.has(name);
    items.push(h_flex().id(`stale-${name}`).h(22).flex_none().pl(35).pr(8).gap(6).items_center()
      .text_size(11).text_color(t.dim).cursor_pointer().rounded(6).hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => {
        isOpen ? open.delete(name) : open.add(name);
        localStorage.setItem("groups.staleOpen", JSON.stringify([...open]));
        cx.notify();
      })
      .child(div().flex_1().truncate().child(`Stale · ${stale.length}`))
      .child(svg(`mods/workspace-chrome/chevron-${isOpen ? "down" : "right"}.svg`).size(11).flex_none()));
    if (!isOpen) continue;
    const at = stale.findIndex((r) => r.w.active);
    if (at >= 0) activeAt = items.length + at;
    items.push(...stale.map(draw));
  }
  return { items, activeAt };
}

// The 18px avatar: the icon on a tile edged in the space's color, else the initial on
// that color. Clicking it opens the icon picker.
export function avatar(w, icon, initial, fill, t, cfg) {
  const pools = [...cfg.groups.map((g) => ({ name: g.name, icons: cfg.poolOf(g.name) })), { name: cfg.other, icons: cfg.icons }]
    .filter((g) => g.icons.length);
  const box = h_flex().id(`avatar-${w.id}`).size(18).flex_none().rounded(5).items_center().justify_center()
    .cursor_pointer().hover((s) => s.opacity(0.8))
    .on_click((_e, cx) => {
      cx.stop_propagation();
      const groups = [...cfg.groups.map((g) => g.name), cfg.other];
      openOverlay({ mod: "space-icon", kind: "popup", width: 300, height: 520, props: { space: w.id, name: w.name, pools, groups } });
    });
  if (icon) return box.bg(t.raised).border_1().border_color(fill).text_size(11).child(icon);
  return box.bg(fill).text_size(10.5).font_bold().text_color("#ffffff").child(initial);
}

