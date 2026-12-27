# Legacy documents

From 2026-10-02 to 2026-10-15 the project was planned and built with the GSD workflow, whose files lived in
`.planning/`. GSD was removed on 2026-10-15. This folder keeps the parts worth reading again: the project's
intent, research, the decisions behind each phase, and the checks that were still open. Everything else (plans,
per-plan summaries, pattern maps, discussion logs, code reviews, config) is in git history before that commit.

`PROJECT_REVIEW.md` is older: the code review of September 2026 and what came of it. It joined this folder on 2026-12-27, when nearly all of its points had been dealt with; section marks such as `§5.1` in code comments refer to it.

**Kept as a memento.** Nothing here is kept up to date, and nothing here is a plan or a source of facts about the game: for those see
[README.md](../../README.md), [ROADMAP.md](../../ROADMAP.md) and the guides in [docs/](../).

## Project

| File | What it holds |
|------|---------------|
| `project/PROJECT.md` | The project's goal, core value and constraints |
| `project/REQUIREMENTS.md` | The requirement list the phases were built against |
| `project/ROADMAP.md` | Phases 1–8.2 with goals and success criteria, plus five backlog ideas (999.1–999.5) |
| `project/STATE.md` | Running decision log across all phases, open todos and blockers at the time GSD was removed |

Phases 5 (single-player campaign) and 7 (standalone app) were never started; 8.2 (bedroom looks and effects) was
discussed but not planned.

## Research

`research/` is the domain research done before the roadmap: what the features should be (`FEATURES.md`), the
architecture and stack (`ARCHITECTURE.md`, `STACK.md`), what tends to go wrong (`PITFALLS.md`) and a summary.

`codebase/` is a map of the code as of 2026-10-02. `CONCERNS.md` lists known weak spots; the rest overlaps
`.claude/CLAUDE.md`.

## Phases

Each phase folder keeps its `CONTEXT.md` (the decisions taken before building), its `VERIFICATION.md` and `UAT.md`
(what was checked, and what a human still had to check), and `deferred-items.md` (follow-ups it did not do).

| Phase | Verification | Human checks (UAT) |
|-------|--------------|--------------------|
| 01 Server-run bots in TDM | passed | complete |
| 02 Live on the Pi | not finished | none |
| 03 Pilot career and match loop | passed | complete |
| 04 CTF, co-op waves and rotation | human checks needed | open |
| 06 Controls and first-run polish | human checks needed | open |
| 08 Bedroom CTF map (headless) | gaps found | none |
| 08.1 Bedroom in the browser (greybox) | human checks needed | open, 7 checks not started |
| 08.2 Bedroom looks and effects | not started | none |

Phase 06 also keeps `startup-before.json` and `startup-after.json`, two startup bench runs of that time.
Phases 08 and 08.1 keep their `RESEARCH.md`, since 8.2 would build on them.
