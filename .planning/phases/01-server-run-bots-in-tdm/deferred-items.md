# Phase 1 deferred items

Out-of-scope findings logged by executors. Not fixed in the plan that found them.

## From Plan 01-09 (docs)

- **Stale header comment in `src/net/protocol.js`** (lines ~11-13): the Modes block still says tdm bots are "flown by the host" and the score is "unlimited for now". Since protocol v12 the server flies TDM bots (`MODES.tdm.serverBots`), and `MATCH.scoreLimit` is 25. Plan 01-09 was docs-only (no `src/` changes), so the comment was left for the next code plan that touches `protocol.js`.
- **A public IP address in the multiplayer docs** (pre-existing, not added by 01-09): `docs/multiplayer/server-hosting-quick-start.md` (the `--public` example) and `docs/multiplayer/game-modes.md` (the `SERVER` example) name a concrete public IPv4. The owner may want a placeholder such as `<public-ip>` before pushing (T-01-30 only forbade adding new ones).
