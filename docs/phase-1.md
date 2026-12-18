# Phase 1 integration notes

## Preserved
All four source repository tips are pinned in source-snapshots.json and backed up in their original repositories. This integration branch preserves the original master history; imported repositories are source snapshots rather than Git merge parents.

The Combat toolkit is the primary app. The original start page is kept under legacy/combat; the root start page adds the Class Compendium link. The original classic game, Tactical Fable prototype and Class Explorer wrapper are preserved intact under legacy/. Their known failures are not repaired here.

## Class import
43 base records, 78 advanced entries, and 157 prestige entries were extracted from the Python-wrapped React source. The standalone compendium displays the union of the imported class names and the Combat roster, without adding unimplemented classes to battle. Repeated prestige entries and conflicts in class tiers remain intentional pending Phase 3.

## Phase 2 acceptance gates
- Verify all pages and links in a live browser, including mobile.
- Extract one shared engine from Combat Sim and Quickstart without changing current rules.
- Wire deterministic RNG, undo and serialization with validation and handler restoration.
- Standardize encounter, party, map and saved-game formats; migrate existing ft_setup data safely.
- Add syntax checks, browser smoke tests, automated combat tests and CI.
- Review licensing and public release readiness before deploying.
- Do not archive source repositories or change their Pages configuration until authorized.

## Scope and limitations
This is a staging import, not a tested release. No live match simulation or browser verification is claimed. The imported Tactical Fable utility's undo/serialization limitations remain. No class mechanics, new factions, progression rules, or balance changes are introduced.
