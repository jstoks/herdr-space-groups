// Picks a space's sidebar icon and group. Opened as a popup with props
// { space, name, pools: [{ name, icons }], groups: [names] }; choices go to
// shared("space.icons") and shared("space.groups").
// Typing a prompt and pressing Enter asks Claude (claude -p) for matching emoji.
// "New" in the GROUP row names a new group and puts the space in it. Opened with props
// { newGroup: true } it is only that: a name box that adds a group to shared("space.madeGroups").

import { View, div } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { props, closeOverlay, theme, shared, setShared, exec } from "herdr";

const EMOJI = /\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*|[\u2660\u2663\u2665\u2666]\uFE0F?/gu;

// Herdr's PATH lacks version managers' bins, so find claude (and the node beside it) directly.
const FIND_CLAUDE = `
for d in /usr/local/bin /opt/homebrew/bin "$HOME"/.asdf/installs/nodejs/*/bin "$HOME"/.local/bin; do
  [ -x "$d/claude" ] && C="$d"
done
[ -n "$C" ] || { echo "claude not found" >&2; exit 127; }
PATH="$C:$PATH" exec claude -p --model haiku --tools "" --no-session-persistence "$1" </dev/null`;

// The groups the picker offers: those it was opened with (the "other" group last) plus any
// made since, before "other".
function groupNames(p) {
  const given = p.groups ?? [];
  const made = (shared("space.madeGroups") ?? []).map((g) => g?.name).filter((n) => n && !given.includes(n));
  return [...given.slice(0, -1), ...made, ...given.slice(-1)];
}

export default class SpaceIcon extends View {
  init(_props, cx) {
    this.handle = cx.focus_handle();
    this.naming = Boolean(props()?.newGroup);
    this.groupInput = InputState.new({ placeholder: "Group name" });
    this.groupInput.on("change", (_e, cx) => cx.notify());
    this.groupInput.on("submit", (_e, cx) => this.makeGroup(cx));
    if (this.naming) { this.groupInput.focus(); return; }
    this.input = InputState.new({ placeholder: "Describe it, e.g. sneaky shark at a poker table" });
    this.input.on("change", (_e, cx) => cx.notify());
    this.input.on("submit", (_e, cx) => this.generate(cx));
    this.input.on("focus", (_e, cx) => { this.inputFocused = true; cx.notify(); });
    this.input.on("blur", (_e, cx) => { this.inputFocused = false; cx.notify(); });
    this.input.focus();
    this.generated = [];
  }

  generate(cx) {
    const prompt = this.input.value().trim();
    if (!prompt || this.busy) return;
    this.busy = true;
    this.error = null;
    cx.notify();
    const ask = `Suggest 12 distinct emoji that fit this description of a workspace icon: "${prompt}". `
      + "Reply with only the emoji, separated by single spaces, nothing else.";
    cx.spawn(async (cx) => {
      try {
        const r = await exec("/bin/sh", ["-c", FIND_CLAUDE, "sh", ask], { timeout: 60000 });
        const found = [...new Set(r.stdout.match(EMOJI) ?? [])];
        this.generated = found;
        if (!found.length) this.error = r.code === 0 ? "No emoji came back. Try another prompt." : (r.stderr.trim() || "claude failed");
      } catch (e) {
        this.error = String(e?.message ?? e);
      }
      this.busy = false;
      cx.notify();
    });
  }

  set(icon) {
    const p = props();
    const icons = { ...(shared("space.icons") ?? {}) };
    if (icon) icons[p.space] = icon; else delete icons[p.space];
    setShared("space.icons", icons);
    closeOverlay(p.overlay);
  }

  // Puts the space in a group by hand (null: by folder again). Stays open.
  setGroup(name, cx) {
    const groups = { ...(shared("space.groups") ?? {}) };
    if (name) groups[props().space] = name; else delete groups[props().space];
    setShared("space.groups", groups);
    cx.notify();
  }

  // Adds the typed group (if new) and, from the picker, puts the space in it.
  makeGroup(cx) {
    const p = props() ?? {};
    const name = this.groupInput.value().trim();
    if (!name) return;
    const made = shared("space.madeGroups") ?? [];
    if (!(p.groups ?? []).includes(name) && !made.some((g) => g.name === name)) setShared("space.madeGroups", [...made, { name }]);
    if (p.newGroup) { closeOverlay(p.overlay); return; }
    this.setGroup(name, cx);
    this.naming = false;
    this.groupInput.set_value("");
    this.input.focus();
  }

  render(_cx) {
    const t = theme();
    const p = props() ?? {};
    const nameBox = () => Input.new(this.groupInput).h(28).px(10).rounded(7).border_1().border_color(t.accent)
      .bg(t.background).text_size(12.5).text_color(t.foreground);
    if (p.newGroup) {
      return v_flex().id("group-new").track_focus(this.handle)
        .on_key_down((e, cx) => {
          if (e.key !== "escape") return;
          closeOverlay(props().overlay);
          cx.stop_propagation();
        })
        .size_full().p(12).gap(8).rounded(8).bg(t.popover)
        .child(h_flex().items_center()
          .child(div().flex_1().text_size(13).font_semibold().text_color(t.foreground).child("New group"))
          .child(div().text_size(11).text_color(t.dim).child("Enter · Esc")))
        .child(nameBox());
    }
    const current = (shared("space.icons") ?? {})[p.space];
    const all = (p.pools ?? []).flatMap((g) => g.icons ?? []);
    const action = (id, label, onClick) =>
      h_flex().id(id).h(26).px(10).items_center().rounded(6).bg(t.raised).text_size(12).text_color(t.foreground)
        .cursor_pointer().hover((s) => s.bg(t.hover)).on_click(onClick).child(label);
    const cell = (icon, key) =>
      h_flex().id(key).size(30).items_center().justify_center().rounded(6).text_size(17).cursor_pointer()
        .when(icon === current, (el) => el.bg(t.selected).border_1().border_color(t.accent))
        .hover((s) => s.bg(t.hover)).on_click(() => this.set(icon)).child(icon);
    return v_flex()
      .id("space-icon")
      .track_focus(this.handle)
      .on_key_down((e, cx) => {
        if (e.key !== "escape") return;
        closeOverlay(props().overlay);
        cx.stop_propagation();
      })
      .size_full().min_h(0).p(12).gap(10).rounded(8).bg(t.popover)
      .child(h_flex().items_center().gap(8)
        .child(div().flex_1().truncate().text_size(13).font_semibold().text_color(t.foreground).child(p.name ?? "Space icon"))
        .child(div().text_size(11).text_color(t.dim).child("Esc")))
      .child(Input.new(this.input).h(32).px(10).rounded(7).border_1().border_color(this.inputFocused ? t.accent : t.input)
        .bg(t.background).text_size(12.5).text_color(t.foreground))
      .when(this.busy, (el) => el.child(div().text_size(11.5).text_color(t.muted).child("Asking Claude…")))
      .when(Boolean(this.error), (el) => el.child(div().text_size(11.5).text_color(t.blocked).child(this.error)))
      .when(this.generated.length > 0, (el) => el.child(v_flex().gap(4)
        .child(div().text_size(10.5).text_color(t.dim).child("GENERATED"))
        .child(h_flex().flex_wrap().gap(2).children(this.generated.map((icon, i) => cell(icon, `gen-${i}`))))))
      .child(h_flex().gap(6)
        .child(action("random", "🎲 Random", () => all.length && this.set(all[Math.floor(Math.random() * all.length)])))
        .child(action("auto", "Auto", () => this.set(null))))
      .when((p.groups ?? []).length > 0, (el) => {
        const pinned = (shared("space.groups") ?? {})[p.space] ?? null;
        const chip = (id, label, name) => h_flex().id(id).h(24).px(9).items_center().rounded(12).text_size(11.5).cursor_pointer()
          .border_1().border_color(pinned === name ? t.accent : t.input).bg(pinned === name ? t.selected : t.raised)
          .text_color(t.foreground).hover((s) => s.bg(t.hover)).on_click((_e, cx) => this.setGroup(name, cx)).child(label);
        return el.child(v_flex().gap(4)
          .child(div().text_size(10.5).text_color(t.dim).child("GROUP"))
          .child(h_flex().flex_wrap().gap(4)
            .child(chip("group-auto", "By folder", null))
            .children(groupNames(p).map((name, i) => chip(`group-${i}`, name, name)))
            .when(!this.naming, (el) => el.child(h_flex().id("group-make").h(24).px(9).gap(4).items_center().rounded(12)
              .text_size(11.5).cursor_pointer().border_1().border_color(t.input).text_color(t.muted)
              .hover((s) => s.bg(t.hover).text_color(t.foreground))
              .on_click((_e, cx) => { this.naming = true; this.groupInput.focus(); cx.notify(); })
              .child("+ New"))))
          .when(this.naming, (el) => el.child(nameBox())));
      })
      .child(v_flex().flex_1().min_h(0).gap(8).overflow_y_scrollbar()
        .children((p.pools ?? []).map((g, gi) => v_flex().gap(4)
          .child(div().text_size(10.5).text_color(t.dim).child((g.name ?? "").toUpperCase()))
          .child(h_flex().flex_wrap().gap(2).children((g.icons ?? []).map((icon, i) => cell(icon, `icon-${gi}-${i}`)))))));
  }
}

