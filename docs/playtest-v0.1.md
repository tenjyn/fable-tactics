# Approved v0.1 isolated mechanical playtest

Owner approved R01–R09 on December 17, 2026. Original combat modes, character data, progression workshop, source snapshots and production remain untouched. The new entry point is playtest.html, linked from Start.

## Implemented
- Pure clone/validate/apply command path with deterministic RNG, original derived stats, damage, terrain and hex geometry. Fixed round queue, 2 AP, shared EP, split movement, one damaging action, nonstacking timed statuses, cooldowns, reactions, persistent Defend and Disengage.
- All 57 existing combat profiles, up to three original equipped skills. Seven priority skills explicitly implemented: Taunt, Shield Wall, Power Strike, Heal, Pinning Shot, Quickdraw, Life Leech. Remaining 161 are visible but unavailable in this profile; original modes retain every existing handler.
- Rout, survive, hold objective; round-limit resolution. AI selects from exactly the same legal commands and validates through the same reducer. No extra AI actions or separate damage path.
- Versioned command replay with initial setup/seed and original class/skill snapshots; source mismatch rejected, exact replay and undo. Separate local save key.
- Campaign XP ledger in separate local storage, equal configured reward per persistent allied participant including defeated participants, successful encounter only, idempotent by encounter ID. Level curve 1–20 and eligibility 5/10. No stat changes or automatic unlocks. Saved Party Builder records may supply persistent character IDs; new default skirmish units do not.
- New UI: 1–2 classes per side by default, saved-party import up to 40 units, seed, objective, manual actions for either side, AI command/run, save/load/export/import/undo, XP recording.

## Verification
Direct 100-run simulation of the new engine: 68 ally wins, 32 enemy wins, 0 draws/caps/errors; 57 profiles covered, 2,407 committed commands, max 52; 10 sampled exact replays. Objective outcomes include 32 hold wins, 36 rout wins, 32 allied rout losses. Targeted tests exercise explicit survive and timeout outcomes. Compare only against this new test configuration, not prior legacy balance metrics. CI tests added.

## Remaining work / scope boundaries
- 161 remaining skills require semantic definitions; no silent fallback to unrelated generic abilities. Generalized cone/line/aura/global effects and triggers, forced movement/knockback, jobs/passives, advanced/prestige stats, equipment, growth, class tier conflicts D01–D04, additional capture/escort objectives, and complete campaign integration remain deferred. Shield Wall's knockback immunity is represented by the status; forced displacement itself is not implemented. Bleed/Guard/Root/Inspire/Shield status support exists but priority batch does not expose every status via a skill.
- AP/EP gifts, cooldown and resource exceptions, scenario/map editor integration, AI tactical quality and larger-map performance need subsequent tests. Rules profile is approved for playtest only, not global production activation.
- Playtest XP is separate from original Workshop XP to prevent experimental progression overwriting original records. No authenticated server storage. Local ledger protects against replaying the same encounter ID, not edited files or deliberate client tampering.
- New seed hashing avoids prior string-sum collisions; random variance and original damage formula preserved. Save snapshots reject source drift rather than silently migrate. Replay log captures committed commands; state is reconstructed from seed and rules version.
