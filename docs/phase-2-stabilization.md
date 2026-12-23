# Phase II stabilization — December 17, 2026

- Ubuntu 24.04 runner pin preserves compatibility with Playwright 1.56.1. CI on commit 0b1ed02 passed including Chromium.
- Retained concurrent pure damage/initiative module and defeated-actor initiative anchor.
- Extracted independent grid geometry/LOS, terrain normalization, pathfinding, combat-state and AI turn execution modules. Runtime remains the UI and turn-flow coordinator, with existing ability/status definitions. No class stats, damage formula or skill metadata changed.
- Fixed AI moving while rooted and consuming unsuccessful abilities, LOS crossing non-playable gaps, setup actions changing active maps, stale movement validation, invalid/overlapping placement on battle start, EP reset on restart, invalid blocked save positions, terrain prototype lookups and cross-mode imports of large boards. Quick Start manual width/height controls retain their 15-cell limit; imported boards may be up to 30 cells per side.
- 100 matched pre/post-module seeded battles: 51 ally wins, 49 enemy wins, 0 exceptions, 0 capped; mean AI turns 25.04 before, 25.11 after.
- 1,000 further seeded battles: 492 ally wins, 508 enemy wins, 0 capped/stalled/error, mean 26.27 AI callbacks, maximum 116. All 57 combat class names represented, both modes, teams 1–4, hex default or mixed passable terrain rectangular maps. See phase-2-simulations.json.
- Simulations execute the actual runtime and synchronous AI callbacks with a simulated DOM and rendering suppressed. These are not real-browser matches, exhaustive skill tests, or a balance certification. Water, disconnected boards, all scenarios and all skill interactions require targeted tests. Full action-by-action replay, pure command/state reducer, persistent campaign and complete class reconciliation are future work.
- Original repositories and main are untouched. Integration branch only; do not publish without final review.
