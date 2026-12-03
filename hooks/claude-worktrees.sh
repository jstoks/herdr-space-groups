#!/bin/sh
# Claude Code hook for space-groups: labels the Herdr terminal Claude runs in so the
# Spaces sidebar can show where its agents work.
#
#   agent.worktree.<agent_id> = {"path", "title", "status", "at"}  a sub-agent working in a
#                                worktree of its own (Agent with isolation "worktree")
#   work.folder = <path>         the session itself is in a worktree (EnterWorktree)
#
# PreToolUse(Agent) queues the description; SubagentStart pairs it with the new agent (the
# oldest queued of its type) and labels it when it runs in a worktree of its own;
# SubagentStop removes the label; PostToolUse(EnterWorktree/ExitWorktree) sets and clears
# work.folder; SessionStart clears what a killed session left behind.
#
# Outside Herdr, or without hc and jq, it does nothing.
[ -n "$HC_TERMINAL_ID" ] || exit 0
command -v hc >/dev/null 2>&1 && command -v jq >/dev/null 2>&1 || exit 0

in=$(cat)
field() { printf '%s' "$in" | jq -r "$1 // empty"; }
t=$HC_TERMINAL_ID
dir="${TMPDIR:-/tmp}/claude-worktrees/$t"
mkdir -p "$dir"
safe() { printf '%s' "$1" | tr -c 'A-Za-z0-9._-' '_'; }
now_ms() { jq -n 'now * 1000 | floor'; }
label() { hc label "$t" "$@" >/dev/null 2>&1; }

# A linked worktree (its git folder isn't the repo's own), or nothing.
linked() {
  g=$(git -C "$1" rev-parse --path-format=absolute --git-dir 2>/dev/null) || return 1
  c=$(git -C "$1" rev-parse --path-format=absolute --git-common-dir 2>/dev/null) || return 1
  [ "$g" != "$c" ]
}

case $(field .hook_event_name) in
PreToolUse)
  type=$(safe "$(field .tool_input.subagent_type)")
  desc=$(field .tool_input.description | tr '\n\t' '  ' | sed 's/ *$//' | cut -c1-120)
  # One file per queued description; the name sorts oldest first.
  printf '%s' "$desc" > "$dir/${type:-general-purpose}.$(now_ms).$$.queue"
  ;;
SubagentStart)
  id=$(field .agent_id)
  [ -n "$id" ] || exit 0
  type=$(safe "$(field .agent_type)")
  desc=""
  # Claim the oldest queued description of this type; mv is atomic, so two starts never share one.
  for q in $(ls "$dir/${type:-general-purpose}".*.queue 2>/dev/null | sort); do
    if mv "$q" "$q.$id" 2>/dev/null; then desc=$(cat "$q.$id"); rm -f "$q.$id"; break; fi
  done
  cwd=$(field .cwd)
  # Only an agent in a checkout of its own: not the project, not the session's own worktree.
  [ -n "$cwd" ] && [ "$cwd" != "$CLAUDE_PROJECT_DIR" ] && linked "$cwd" || exit 0
  work=$(hc get "$t" --json 2>/dev/null | jq -r '.labels["work.folder"] // empty')
  [ "$cwd" != "$work" ] || exit 0
  value=$(jq -nc --arg p "$cwd" --arg d "$desc" --argjson at "$(now_ms)" '{path: $p, title: $d, status: "working", at: $at}')
  label "agent.worktree.$id=$value"
  ;;
SubagentStop)
  id=$(field .agent_id)
  [ -n "$id" ] && label "agent.worktree.$id="
  ;;
PostToolUse)
  case $(field .tool_name) in
  EnterWorktree)
    path=$(field .tool_response.worktreePath)
    [ -n "$path" ] && label "work.folder=$path"
    ;;
  ExitWorktree)
    label "work.folder="
    ;;
  esac
  ;;
SessionStart)
  rm -f "$dir"/*.queue "$dir"/*.queue.*
  stale=$(hc get "$t" --json 2>/dev/null | jq -r '.labels // {} | keys[] | select(startswith("agent.worktree.")) | . + "="')
  [ -n "$stale" ] && label $stale
  ;;
esac
exit 0
