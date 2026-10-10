---
name: running-tests-node18
description: Dev PC is on Node 24 since 2026-10-02 — browser suites run directly (no playwright-core workaround); still need BROWSER_PATH to Chrome.
metadata:
  node_type: memory
  type: reference
  originSessionId: dcdb14c0-fff0-4914-a593-24c945a8e959
  modified: 2026-10-02T16:52:29.717Z
---

- Marcin upgraded to Node 24.19.0 / npm 11.17 on 2026-10-02 (GSD phase 1, plan 01-01; `engines.node >=24` on master). The old Node-18 scratch `playwright-core` workaround is no longer needed.
- Browser suites (`npm run test:browser`, `npm run test:mp-browser`, balance, bench) still use the system Chrome: `BROWSER_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe"` (Playwright's own Chromium is not installed).
- Golden ace trace: `ACE_TRACE_RECORD=1 npm run test:browser -- aceTrace` re-records `tests/fixtures/ace-trace.json` on master; normally the probe compares exactly.

Related: [[vibepilot-branches]].
