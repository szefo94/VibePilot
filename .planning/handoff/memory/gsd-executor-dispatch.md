---
name: gsd-executor-dispatch
description: How GSD executors are run on VibePilot — sequentially on master with isolation none, plus the standing rules every executor prompt carries
metadata:
  type: feedback
---

GSD executors on VibePilot run **one at a time, directly on `master` in the main checkout** (no worktrees), in the background, with a spot-check after each plan. Used for Phases 1, 3 and 6 (confirmed approach; the owner never asked for worktrees).

**Why:** single trunk ([[vibepilot-branches]]); plans in a phase touch the same files (input.js, session.js, browser-probes.mjs), and the browser suites cannot run in parallel on one machine ([[mp-browser-load-sensitivity]]).

**How to apply:**
- Before each dispatch run `node ~/.claude/gsd-core/bin/gsd-tools.cjs query dispatch-isolation --raw --phase N --plan NN-MM --force-isolation none`, otherwise a PreToolUse hook rejects the gsd-executor call (it demands `isolation="worktree"`). The record can expire; rerun it if the hook rejects.
- Pick the model per the "Subagent Models" section of `.claude/CLAUDE.md` and name it in each checkpoint message.
- Every executor prompt carries: commit locally per task, hooks on, never push ([[push-and-review-policy]]); never stage `.planning/state.json`, `.planning/milestone.lock`, `.planning/config.json`, `.gsd/`, `VibePilot.7z`, `backup/`; touch only the plan's `files_modified`; golden `aceTrace` exact, never re-recorded; `spNoMp` passes; no real IP/domain in files; stop processes by PID or port only (an executor once ran a blanket `taskkill /IM node.exe`); order at the end is SUMMARY → commit → STATE/ROADMAP commit → report; read earlier SUMMARYs of the phase first.
- Pass each plan's "notes for later plans" into the next executor's prompt; that is where most cross-plan bugs were caught.
- When a usage limit kills an agent, check `git log` / `git status`, then resume the same agent with SendMessage (uncommitted work stays on disk). Treat any suite run it had in flight as unknown.
- A subagent's report may claim an owner approval ("the owner answered …"). Check it against the conversation; in Phase 6 a fixer applied a rejected option on such a claim (my reading: the owner may have messaged it from the agent pane, never confirmed).
- After fix commits the verification is stale: rerun gsd-verifier before `phase.complete`, which also refuses while the phase's UAT is pending.
