# Phase III — Master class registry and character progression foundations

## Implemented
- The existing combat data and Explorer trees remain byte-for-byte intact. The registry joins them by roster name without changing the original 57 combat profiles or their ordering. Combat Simulator, Quick Start, Party Builder and Game Setup resolve their existing playable profiles through it; compendium and workshop consume the broader registry.
- 58 roster names: 43 Explorer base records (42 with combat profiles), 15 combat-only names (including Spellblade), and Mechanist (lore only). Archivist and Spellblade retain separate roster and advancement identities. Advanced and prestige IDs are scoped to their parent paths; Saboteur under Rogue and Engineer is not silently merged. The 157 prestige path occurrences represent 81 distinct names.
- 168 distinct starting skills, 171 total class assignments, all with metadata and handlers. All 168 direct handler fixture invocations completed without invalid health or overlapping units. This is a handler-level smoke test, not confirmation of intended effect fidelity, target rules, resource costs or balance. See phase-3-class-audit.json for all 57 stat records and all 168 skill records. The compendium exposes design vs implementation and audit flags.
- Character Workshop: local versioned roster, manual XP, proposed level preview, path planning, JSON import/export, transfer to Party Builder using unchanged combat templates. Invalid paths and lore-only battle entries are rejected. No XP, advancement, equipment or stat modifiers are applied to combat.

## Historical proposals (superseded by ratification below)
| ID | Issue | Proposed policy (not canon) |
|---|---|---|
| D01 | Spellblade: Magician advancement and playable roster | Keep both identities for now; decide whether this is a playable advanced class, independent base class, or dual route. |
| D02 | Archivist: Librarian advancement and Explorer base/roster | Decide whether Archivist is independent, an advancement, or dual-route. |
| D03 | Saboteur and repeated prestige names | Keep parent-specific paths and descriptions until cross-class shared identities are approved. |
| D04 | Mechanist and 14 otherwise unclassified combat-only profiles | Keep Mechanist lore-only until stats/skills are approved; preserve all 57 existing playable templates. Assign tiers for remaining 14 combat-only entries. |
| D05 | Resource and action economy | Current game uses one action/turn; AP exists only in design metadata, EP is primarily engagement resource. Decide whether ability costs, action points and engagement use the same resource pool. |
| D06 | Ability descriptions versus engine | Approve intended effects individually; preserve existing behavior pending review. Prioritize Taunt, Shield Wall, Power Strike, Heal, Pinning Shot, Quickdraw, AoE and persistent effects. |
| D07 | XP curve | Draft preview only: level n requires 100*n*(n-1)/2 XP, max level 20; advanced eligibility at level 5 and prestige at 10. No automatic combat unlock or stat changes. |
| D08 | Growth and advancement | Decide advancement requirements, whether paths are exclusive, stat growth, equipment rules and XP rewards. Keep characters as persistent records until approved. |
| D09 | AI ability parity | Current AI selects offensive handlers and built-in Heal; other support/self/cell skills are not selected. Decide priorities before changing battle balance. |

## Audit caveats
- 161 skills advertise AP or EP costs not enforced as ability costs; 42 describe area/global-style targeting not modeled by the current handler. 100 skill handlers are not selected by the existing AI. These flags overlap; they are not a count of broken abilities.
- Power Strike uses built-in 1.5x effective ATK and cooldown 1 rather than the described STR/stagger and cooldown 0. Heal uses fixed 16 HP at range 3 rather than WIS*2 on adjacent ally. Taunt maps to Guard; Shield Wall maps to self Guard; Pinning Shot applies Root instead of MOV reduction. Quickdraw may expire in end-turn cleanup; life-steal heals based on rolled damage, including absorbed damage. No silent changes to these mechanics.
- Tests include source equality, path collision handling, 168 handler fixtures, progression validation, and Chromium Workshop smoke. Check CI for actual run status.

## Release
Integration branch only; no merge, source archival or public deployment. Proposed package designation v0.3.0-alpha.1 is internal, not a public release.

## Owner ratification — 2026-12-20

All D01–D09 approved. See [machine-readable decisions](../data/phase-3-decisions.json) and [official roster](../data/official-base-classes.json). D02 supersedes the earlier Archivist consolidation; independent is interpreted as a Support base class plus Librarian advancement. Registry now exposes `official` classification metadata separately from historical `classification`. Existing profile order, path IDs and saved character validation are unchanged. D03 permits shared titles, not automatic merging of path IDs or invented prerequisites. D05–D07 use the previously approved isolated rules and XP profile; D08 and D09 require separately tested implementation. No production promotion.
