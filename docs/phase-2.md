# Phase 2 — Shared architecture (integration preview)

- Both battle pages now share src/combat/runtime.mjs, derived from Combat Simulator. Existing layouts, class stats, damage and ability formulas are preserved. Advanced move preview is shared; Quick Start retains its 15-cell rectangular limit.
- src/core/session.mjs adapts the seeded RNG and adds repeatable IDs, turn checkpoints and versioned saves with RNG restoration. Set a seed with ?seed=example. AI timers are invalidated on state changes; battle end explicitly locks actions.
- Both pages provide save/load, JSON import/export, previous/next turn checkpoints and AI resume. Checkpoints are in memory (40 maximum); load starts new history. This is not full action-by-action replay or persistent campaign history.
- Shared contracts preserve ft_setup compatibility, add ft_encounter_v1 and ft_map_v2, and expose saved encounter/map imports. Encounter levels, roles and notes remain reference metadata, not combat modifiers.
- Shared CSS and class-compendium navigation added; page-specific styles remain. Original source snapshots and main remain unchanged.

## Verification
Executed 11 session/contract assertions, 6 combat syntax/core checks and 18 simulated-DOM lifecycle checks before commit. Run npm test on Node 20+ for repeatable checks. For actual browser smoke, install Playwright with npm install --no-save --package-lock=false playwright, run npx playwright install chromium, then npm run test:browser.

## Remaining
Further separate combat rules from DOM rendering; centralize every action's validation and create full action-log replay; define class metadata mechanics; verify cross-mode saves, actual browser interactions and complete match simulations. Legacy Jest tests are separate. Do not deploy before release verification.
