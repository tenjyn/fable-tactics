# Fable Tactics — Unified Edition

The unified edition is maintained on `main` in this authoritative repository. See [repository governance and development register](docs/repository-governance.md). Experimental mechanics remain isolated.

## Start locally

Serve this directory using a static HTTP server (e.g. `python -m http.server 8000`) and open `http://localhost:8000/`. The class compendium uses native JavaScript modules; do not open it directly with file://.

- Start: `start.html`
- Combat: `combat-sim.html`
- Quick Start: `quickstart.html`
- Party Builder: `selector.html`
- Game Setup: `game-setup.html`
- Battlemap Builder: `board-builder.html`
- Unit Icons: `unit-icons.html`
- Class Compendium: `class-compendium.html`

## Imported components

- Primary Combat pages and combat class data retain their original rules and file layout.
- `src/core/engine.mjs` is the experimental Tactical Fable engine, staged for Phase 2; it is not yet used by Combat.
- `data/class-progression.mjs` contains extracted class advancement records; the class compendium reads these and the existing combat roster without changing either.
- `src/characters/ClassExplorer.jsx` retains the extracted React reference component; the browser-ready compendium uses vanilla JS instead.
- `legacy/` preserves original source snapshots, including the known-broken classic and experimental apps. They are not supported play modes yet.
- The original Jest tests and lockfile live in `legacy/classic/`; run `npm ci && npm test` there. These tests cover the original engine only.

See [source provenance](docs/source-snapshots.json) and [integration notes](docs/phase-1.md). No class tier or balance decisions were made in this phase.

## Phase 2 integration

See [Phase 2 notes](docs/phase-2.md). Use `npm test` for the unified test suite. Serve the project over HTTP for native JavaScript modules. The legacy prototypes remain in `legacy/`.

## Phase III

See [class registry and progression notes](docs/phase-3.md) and [full class audit](docs/phase-3-class-audit.json). Open `character-workshop.html` to save characters and plan draft advancement paths. Progression does not change combat mechanics.

## Mechanical ruleset (draft)

See [Core Mechanical Ruleset v0.1](docs/mechanical-ruleset-v0.1.md) and its [inactive proposed rules profile](data/ruleset-v0.1.proposed.json). No draft rules are activated in the game; owner approval and implementation tests are required.

## Approved isolated playtest

Open [Ruleset Playtest](playtest.html) for the approved R01–R09 prototype. See [implementation and limitations](docs/playtest-v0.1.md). Existing modes are unchanged.

## Martial ability playtest

Open [Martial Playtest](martial-playtest.html). [Mechanical audit and provisional interpretations](docs/martial-playtest-v0.1.md) and [mirrored duel results](docs/martial-balance-v0.1.json). Earlier modes and saves remain separate.

## Official class canon — December 18, 2026

The [official base-class roster](data/official-base-classes.json) establishes 32 conventional base classes (16 Combat, 10 Support, 6 Utility) and an independent Folk Companion classification. It supersedes historical base-class counts and classifications in earlier design notes. Ninja and Rogue remain independent; Archivist is independent and also a Librarian advancement (D02, December 20); Tinker and Scrapper remain consolidated into Engineer. All existing playable templates and advancement records remain preserved while runtime migration and individual progression decisions are pending. The historical registry and playtest may still expose legacy profiles; they do not define the official starting roster.

## Phase III design ratification — December 20, 2026

[D01–D09 decisions](data/phase-3-decisions.json) are approved. Spellblade is a playable Magician advancement; Mechanist remains lore-only. Registry official metadata is separate from historical source classification. No automatic growth, equipment or advancement unlocks are applied.

## Phase III.B hierarchy reconciliation

[Design review](docs/phase-3b-hierarchy.md) and [machine-readable proposal](data/phase-3b-hierarchy.proposed.json). All 32 official bases covered; existing source paths preserved; no runtime activation.

## Phase III.B ratification — December 23, 2026

[B01–B07 ratification](docs/phase-3b-ratification.md) and [official design baseline](data/phase-3b-hierarchy.ratified.json). Design approved; runtime activation deferred. Historical proposal retained.

## Repository consolidation

PR #18 merged December 23, 2026. Secondary repositories are retired from active development. See [governance](docs/repository-governance.md) for remaining verification and archive requirements.
