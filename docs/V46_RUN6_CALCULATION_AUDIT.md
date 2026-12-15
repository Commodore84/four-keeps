# V46 Run 6 — Verified combat calculation recording

## Source audit
- `campaign.ts::rollDuelAttack` already computes the final selected d20, attack bonus, hit/miss and every rolled damage die before saving. Newly resolved classic/player attacks now record those exact values, plus weapon, Sneak Attack and True Strike components.
- `campaign.ts::rollPlayerGrappleSave`, `rollPlayerGrappleEscape`, `rollPlayerShoveSave` compute the final d20, ability and proficiency bonuses and DC. New saves capture those values without changing success or effects.
- `campaign.ts::resolveCombatSpellSave` records the training enemy's d20, actual Mind Sliver penalty, DC and result. No target AC is included.
- `companionEncounter.ts::attackCompanion` already receives explicitly verified attack dice/modifiers for imported/unified players. New committed player attacks now capture the selected roll and attack bonus. Enemy attack snapshots are not added.
- Unified attacks accept aggregate damage and conditions, not an audited list of individual dice; no dice breakdown is manufactured from totals.
- Other manual, adjudicated, pending reaction, concentration and custom encounter paths lack complete verified provenance and are not altered by this run.

## Storage and protection
- `campaign.combatCalculations?` is an optional, recent-only array of at most 60 verified player-safe records; old campaigns and versioned JSON backups omit it and remain valid.
- Each record contains source kind/label, saved dice, selected die (if applicable), numeric modifier and total, optional verified DC/outcome and engine-calculated components, plus time/id.
- New records are appended only after actual deterministic resolution. No edits to numeric mechanics or DM behavior, no new rolls, no inference of enemy AC/hidden defenses.
- Backup import validates bounded data. Invalid records fail validation rather than being silently trusted.
- Rules breakdown uses these records first and keeps historical fallback text, clearly labeling missing evidence. The UI remains collapsed, read-only and single-scroll.

## Verification and limits
- Full existing test suites plus targeted unit tests for combat attack/damage, imported Rogue, snapshot immutability/bounds, old campaigns, save/reload and hidden-AC redaction.
- iPhone Chromium regression checks stored recorded calculations after page reload.
- Physical-iPhone and WebKit tests are not part of this release gate. Retain original castle SVG, six-pixel header adjustment, and approved layout.
- Follow-on run: assess further gaps (especially verified dice provenance for unified damage, class-specific saving throws and other encounter actions) one small source path at a time, with tests and without inventing historical rolls.
