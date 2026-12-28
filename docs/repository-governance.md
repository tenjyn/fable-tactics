# Unified repository governance — 2026-12-23

Authoritative repository: tenjyn/fable-tactics, main. PR #18 merged through Phase III.B at 39220ce587e685e105536f3b560d0a84858fea12. Secondary repositories tactical-fable, fable-tactics-combat and FableTacticsClasses are retired by policy and contain RETIRED.md; GitHub archive setting requires owner action. Preserve all branches and histories. Historical experimental branches and separate recovery ZIPs/art assets have not been exhaustively reconciled.

## Development register

- Phase I: source snapshots, docs/source-snapshots.json and docs/phase-1.md.
- Phase II: shared runtime and simulations, docs/phase-2.md and docs/phase-2-stabilization.md.
- Phase III: registry and character workshop, docs/phase-3.md and data/phase-3-decisions.json.
- Official roster: data/official-base-classes.json (32 bases).
- Ratified hierarchy: data/phase-3b-hierarchy.ratified.json (96 advanced, 217 prestige paths; design only).
- Approved isolated rules: docs/mechanical-ruleset-v0.1.md and docs/playtest-v0.1.md.
- Experimental martial abilities: docs/martial-playtest-v0.1.md; numerical interpretations remain provisional.
- Deferred: growth, equipment, remaining ability reconciliation, mastery thresholds, Folk Companion mechanics and 71 prestige additions.

All new work must originate from main in this repository, with tests and documentation. No new feature work in retired repositories. Merge does not ratify experimental mechanics.

## Post-merge verification — 2026-12-27

Main commit 20417c4 passed Actions runs 51393559930 and 51393562704. FableTacticsClasses is formally archived; tactical-fable and fable-tactics-combat remain retired but writable.

Branch comparison against imported source commits: master has one unmerged classic maintenance branch (codex/identify-missing-elements-and-issues); three other review branches have no ahead commits. Combat has nine unmerged experimental branches covering responsive design (two variants), hex board (two variants), mechanical skill rules, map-maker conflicts, collapsed quick setup, quick-start troubleshooting, and board customization. Two other branches have no ahead commits. These are historical candidates, not approved changes; compare their patches with current runtime before selectively porting. Do not blindly merge competing variants.

Phase III.C entry gate: preserve ratified hierarchy and existing runtime; prioritize isolated martial advanced-path definitions, then deterministic tests. Separate recovery packages and artwork remain unverified. No claim of exhaustive asset reconciliation.
