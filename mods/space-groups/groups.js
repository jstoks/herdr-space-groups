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
// Groups can also be made in the UI (the folder-plus button by the Spaces heading, or "New"
// in the icon picker's GROUP row). They're kept in shared("space.madeGroups") as
// [{ name, color? }], listed after the configured ones, given a color no other group shows
// when they have none, and shown even while empty so spaces can be dragged onto them.
//
// Dragging a group's heading reorders the groups (shared("space.groupOrder"), names; groups
// not in it keep their config order after those that are). Clicking a group's dot picks its
// color (shared("space.groupColors"), name -> "#rrggbb"), over the configured one.
//
// A space joins the group picked for it in the icon picker or by dragging it onto a group
// (shared("space.groups")),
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
  const other = p.other ?? "Other";
  const configured = (p.groups ?? []).filter((g) => g?.name);
  const picked = shared("space.groupColors") ?? {};
  // A made group without a color gets one no other group shows, while any are left.
  const used = new Set(configured.map((g) => picked[g.name] ?? g.color).filter(Boolean));
  const made = madeGroups()
    .filter((g) => g.name !== other && !configured.some((c) => c.name === g.name))
    .map((g) => {
      if (picked[g.name] || g.color) { used.add(picked[g.name] ?? g.color); return { ...g, made: true }; }
      return { ...g, made: true, auto: true };
    })
    .map((g) => {
      if (!g.auto) return g;
      const start = hash(g.name) % GROUP_COLORS.length;
      let color = GROUP_COLORS[start];
      for (let n = 0; n < GROUP_COLORS.length; n++) {
        const c = GROUP_COLORS[(start + n) % GROUP_COLORS.length];
        if (!used.has(c)) { color = c; break; }
      }
      used.add(color);
      return { ...g, color };
    });
  const groups = [...configured, ...made].map((g) => (picked[g.name] ? { ...g, color: picked[g.name] } : g));
  // Every group's name in display order, "other" last unless it was dragged elsewhere.
  const saved = (shared("space.groupOrder") ?? []).filter((n) => typeof n === "string");
  const all = [...groups.map((g) => g.name), other];
  const order = [...saved.filter((n) => all.includes(n)), ...all.filter((n) => !saved.includes(n))];
  const icons = p.icons ?? DEFAULT_ICONS;
  return {
    groups, other, icons, order,
    colorOf: (name) => (name === other ? picked[name] : groups.find((g) => g.name === name)?.color) ?? null,
    poolOf: (name) => groups.find((g) => g.name === name)?.icons ?? icons,
    clones: Array.isArray(p.clones) ? p.clones : [],
    phoenixPort: p.phoenix_port === true,
    stalePrefix: p.stale_prefix ?? "stale · ",
  };
}

// Groups made in the UI: [{ name, color? }].
export const madeGroups = () => (shared("space.madeGroups") ?? []).filter((g) => typeof g?.name === "string" && g.name);

// Removes a made group; its spaces go back to being grouped by folder.
export function removeGroup(name) {
  setShared("space.madeGroups", madeGroups().filter((g) => g.name !== name));
  const colors = { ...(shared("space.groupColors") ?? {}) };
  if (name in colors) { delete colors[name]; setShared("space.groupColors", colors); }
  setShared("space.groupOrder", (shared("space.groupOrder") ?? []).filter((n) => n !== name));
  const pins = shared("space.groups") ?? {};
  setShared("space.groups", Object.fromEntries(Object.entries(pins).filter(([, g]) => g !== name)));
}

// Moves group `name` to where `target` is: below it when moving down, above it when moving up.
export function moveGroup(cfg, name, target) {
  const order = [...cfg.order];
  const from = order.indexOf(name), to = order.indexOf(target);
  if (from < 0 || to < 0 || from === to) return;
  order.splice(to, 0, order.splice(from, 1)[0]);
  setShared("space.groupOrder", order);
}

// Colors offered for a group's dot.
const GROUP_COLORS = [
  "#d9649a", "#e05555", "#e3814f", "#e0b341", "#3fae6a", "#8a9a5b",
  "#22a99a", "#4fb3d9", "#5b8def", "#8b7cf6", "#c062d4", "#8c8c8c",
];

// The popup a group's dot opens: swatches, a check on the current one, and Default.
// Opened with props { colorMenu: group name, current: color or null }.
export function colorMenu(t) {
  const p = props() ?? {};
  const name = p.colorMenu;
  const set = (color) => {
    const colors = { ...(shared("space.groupColors") ?? {}) };
    if (color) colors[name] = color; else delete colors[name];
    setShared("space.groupColors", colors);
    closeOverlay(p.overlay);
  };
  return v_flex().w_full().p(10).gap(8).bg(t.popover).text_size(12.8)
    .child(div().text_size(11).text_color(t.dim).truncate().child(`${String(name).toUpperCase()} color`))
    .child(h_flex().flex_wrap().gap(6).children(GROUP_COLORS.map((c) => h_flex().id(`color-${c}`).size(22).rounded(11)
      .items_center().justify_center().bg(c).cursor_pointer().border_2()
      .border_color(c === p.current ? t.foreground : c).hover((s) => s.opacity(0.8))
      .on_click(() => set(c))
      .when(c === p.current, (el) => el.child(svg("mods/workspace-chrome/check.svg").size(12).text_color("#ffffff"))))))
    .child(h_flex().id("color-default").h(26).px(8).rounded(6).items_center().text_color(t.foreground).cursor_pointer()
      .hover((el) => el.bg(t.hover)).on_click(() => set(null)).child("Default"));
}

// Puts a space in a group by hand.
export function pinGroup(id, name) {
  setShared("space.groups", { ...(shared("space.groups") ?? {}), [id]: name });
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

// Space ids seen since this copy started. While Herdr starts, spaces() can be empty or
// partial for a moment, so a pick is only dropped once its space was seen and then went away.
const seen = new Set();
export function noteSpaces(ids) {
  for (const id of ids) seen.add(id);
}
export const gone = (id, ids) => seen.has(id) && !ids.has(id);

// Drops picked icons and groups of spaces that were closed.
export function prunePicks(ids) {
  noteSpaces(ids);
  for (const key of ["space.icons", "space.groups"]) {
    const picks = shared(key) ?? {};
    const kept = Object.fromEntries(Object.entries(picks).filter(([id]) => !gone(id, ids)));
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
export const sortId = (cfg) => sortMode(cfg.clones.length > 0).id;
// Whether the groups are sorted too (the menu's checkbox, shared("spaces.sortGroups")). Only
// A–Z and Recent sort groups; Manual and Clone keep the groups' own order.
const groupSorts = new Set(["name", "recent"]);
export const groupsSorted = (cfg) => shared("spaces.sortGroups") === true && groupSorts.has(sortId(cfg));

// The button by the Spaces heading: the sort icon and the current order; opens the menu.
export function sortButton(t, cfg) {
  const clones = cfg.clones.length > 0;
  return h_flex().id("space-sort").px(6).h(22).mr(2).gap(4).items_center().rounded(5).text_size(11).cursor_pointer()
    .hover((s) => s.bg(t.hover).text_color(t.foreground))
    .tooltip("Sort spaces")
    .on_click(() => openOverlay({ mod: "space-groups", kind: "popup", width: 190, height: clones ? 215 : 185, props: { sortMenu: true, clones } }))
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
      .when(m.id === on, (el) => el.child(svg("mods/workspace-chrome/check.svg").size(14).flex_none()))))
    .child(sortGroupsBox(t, on));
}

// "Sort groups too": greyed out and unchecked under Manual and Clone; stays open on click.
function sortGroupsBox(t, mode) {
  const can = groupSorts.has(mode);
  const checked = can && shared("spaces.sortGroups") === true;
  return v_flex().pt(4).mt(4).border_t(1).border_color(t.border)
    .child(h_flex().id("sort-groups").h(31).px(8).gap(9).rounded(7).items_center().text_color(t.foreground)
      .when(can, (el) => el.cursor_pointer().hover((s) => s.bg(t.hover))
        .on_click((_e, cx) => { setShared("spaces.sortGroups", !checked); cx.notify(); }))
      .when(!can, (el) => el.opacity(0.4))
      .child(h_flex().size(14).flex_none().rounded(3).border_1().items_center().justify_center()
        .border_color(checked ? t.accent : t.dim).when(checked, (el) => el.bg(t.accent)
          .child(svg("mods/workspace-chrome/check.svg").size(10).text_color("#ffffff"))))
      .child(div().flex_1().child("Sort groups too")));
}

const recent = (w) => Math.max(0, ...(w.tabs ?? []).map((c) => Math.max(c.changed_at ?? 0, c.working_since ?? 0)));
// main is 0, alt 1, alt-N N; a space outside a clone sorts after every clone.
const cloneNumber = (r, cfg) => {
  const label = r.g ? cloneLabel(r.g.name, cfg) : null;
  if (label == null) return Infinity;
  const n = label.match(/\d+/);
  return n ? Number(n[0]) : label === "main" ? 0 : 1;
};

// Group names in the order they're drawn: their own order, or sorted with the spaces when
// groupsSorted (A–Z by name, Recent by their latest space). The catch-all group stays last then.
export function groupOrder(rows, groupOf, cfg) {
  if (!groupsSorted(cfg)) return cfg.order;
  const named = cfg.order.filter((n) => n !== cfg.other);
  const latest = (name) => Math.max(0, ...rows.filter((r) => groupOf.get(r.w.id) === name).map((r) => recent(r.w)));
  const byName = (a, b) => a.localeCompare(b, undefined, { sensitivity: "base", numeric: true });
  named.sort(sortId(cfg) === "recent" ? (a, b) => latest(b) - latest(a) || byName(a, b) : byName);
  return [...named, cfg.other];
}

// Every space id in the order the grouped list shows them, folded groups included.
export function viewOrder(rows, groupOf, cfg) {
  return groupOrder(rows, groupOf, cfg).flatMap((name) => sortRows(rows.filter((r) => groupOf.get(r.w.id) === name), cfg).map((r) => r.w.id));
}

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
// `drag` lets a header take a dragged space: { dragging: space id or null, over: header name
// under it, move(name, cx), drop(name, cx) }. `hover` is the header the pointer is on.
// `gdrag` drags headers to reorder: { dragging: group name or null, over, start(name),
// move(name, cx), drop(cx) (moves it to `over`, wherever the button comes up) }.
export function groupedRows(rows, groupOf, cfg, draw, t, drag = {}, hover = {}, gdrag = {}) {
  const shut = loadFolded();
  const names = groupOrder(rows, groupOf, cfg);
  const items = [];
  let activeAt = -1;
  for (const name of names) {
    const members = sortRows(rows.filter((r) => groupOf.get(r.w.id) === name), cfg);
    const group = cfg.groups.find((g) => g.name === name);
    if (!members.length && !group?.made) continue;
    const isShut = shut.has(name);
    const color = cfg.colorOf(name) ?? t.dim;
    const target = drag.dragging != null && groupOf.get(drag.dragging) !== name;
    const moving = gdrag.dragging != null && gdrag.dragging !== name;
    const from = names.indexOf(gdrag.dragging), here = names.indexOf(name);
    items.push(h_flex().relative().id(`group-${name}`).h(26).mt(items.length ? 16 : 0).flex_none().pr(8).gap(6).items_center()
      .text_size(11).text_color(t.muted).cursor_pointer().rounded(6).hover((s) => s.bg(t.hover))
      .when(target && drag.over === name, (el) => el.bg(t.selected).border_1().border_color(t.accent))
      .when(gdrag.dragging === name && gdrag.over !== name, (el) => el.opacity(0.5))
      .when(moving && gdrag.over === name, (el) => el.child(div().absolute().left(0).right(0).h(2).bg(t.accent)
        .when(from < here, (line) => line.bottom(0))
        .when(from > here, (line) => line.top(0))))
      .on_mouse_down("left", () => gdrag.start?.(name))
      .on_mouse_move((_e, cx) => {
        if (drag.dragging != null && drag.over !== name) drag.move(name, cx);
        if (gdrag.dragging != null && gdrag.over !== name) gdrag.move(name, cx);
      })
      .on_mouse_up("left", (_e, cx) => {
        if (target) drag.drop(name, cx);
        if (gdrag.dragging != null) gdrag.drop(cx);
      })
      .on_hover((on, cx) => hover.set?.(on ? name : null, name, cx))
      .on_click((_e, cx) => {
        isShut ? shut.delete(name) : shut.add(name);
        localStorage.setItem("groups.folded", JSON.stringify([...shut]));
        cx.notify();
      })
      .child(h_flex().id(`group-color-${name}`).size(15).flex_none().items_center().justify_center().rounded(4)
        .hover((s) => s.bg(t.raised)).tooltip("Group color")
        .on_click((_e, cx) => {
          cx.stop_propagation();
          openOverlay({ mod: "space-groups", kind: "popup", width: 200, height: 130, props: { colorMenu: name, current: cfg.colorOf(name) } });
        })
        .child(div().size(7).rounded(4).bg(color)))
      .child(div().flex_1().truncate().child(name.toUpperCase()))
      .when(Boolean(group?.made) && hover.name === name && drag.dragging == null, (el) => el.child(
        h_flex().id(`group-remove-${name}`).size(16).flex_none().items_center().justify_center().rounded(4)
          .hover((s) => s.bg(t.raised).text_color(t.foreground)).tooltip("Remove group (its spaces go back to their folders)")
          .on_click((_e, cx) => { cx.stop_propagation(); removeGroup(name); cx.notify(); })
          .child(svg("mods/workspace-chrome/x.svg").size(11))))
      .child(div().flex_none().text_color(t.dim).child(String(members.length)))
      .child(svg(`mods/workspace-chrome/chevron-${isShut ? "right" : "down"}.svg`).size(11).flex_none()));
    if (!members.length && !isShut) items.push(div().h(24).flex_none().pl(23).flex().items_center().text_size(11.5)
      .text_color(t.dim).child(drag.dragging != null ? "Drop a space on the heading" : "Drag a space onto the heading"));
    if (isShut) continue;
    // A thin bar in the group's color down the left of its rows, under the heading's dot.
    const rail = (el) => h_flex().flex_none().items_stretch().pl(7).gap(5)
      .child(div().w(2).flex_none().rounded(1).bg(color + "80"))
      .child(div().flex_1().min_w(0).child(el));
    const live = members.filter((r) => !staleName(r.w.name, cfg).stale);
    const stale = members.filter((r) => staleName(r.w.name, cfg).stale);
    const first = live.findIndex((r) => r.w.active);
    if (first >= 0) activeAt = items.length + first;
    items.push(...live.map((r) => rail(draw(r))));
    if (!stale.length) continue;
    const open = loadStaleOpen();
    const isOpen = open.has(name);
    items.push(rail(h_flex().id(`stale-${name}`).h(22).flex_none().pl(35).pr(8).gap(6).items_center()
      .text_size(11).text_color(t.dim).cursor_pointer().rounded(6).hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => {
        isOpen ? open.delete(name) : open.add(name);
        localStorage.setItem("groups.staleOpen", JSON.stringify([...open]));
        cx.notify();
      })
      .child(div().flex_1().truncate().child(`Stale · ${stale.length}`))
      .child(svg(`mods/workspace-chrome/chevron-${isOpen ? "down" : "right"}.svg`).size(11).flex_none())));
    if (!isOpen) continue;
    const at = stale.findIndex((r) => r.w.active);
    if (at >= 0) activeAt = items.length + at;
    items.push(...stale.map((r) => rail(draw(r))));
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

