# Four Keeps — Low-level encounters and NPC party foundation

Date: November 29, 2026. Foundation for Nighthawk levels 1–3 and optional DM-controlled allies.

## User-approved development policy
All saved playtest campaigns are disposable. Expect to start new campaigns. Do not spend development time migrating, reconciling, or preserving historical test saves. This does NOT permit deleting saved data without a request, discarding unrelated dirty repository work, or disregarding approved rules.

## 2024 encounter budgets
- src/game/encounterPlanner2024.ts implements the 2024 DMG per-character Low/Moderate/High encounter XP tables from level 1 through 20. Mixed-level budgets are summed individually; the 2014 monster-count XP multipliers do not apply.
- Generator limits hostile monsters to eight, and to two per character when any party member is level 1–2. The independent assessment warns about extreme solo action economy, large low-level groups, and exceeding the High budget. XP alone does not guarantee survival.
- Seeded deterministic selection considers party levels, stated difficulty, last-encountered monsters, biome/map choice, monster variety, and incomplete traits. The DM-generated encounter API accepts generate2024, environment, partyLevels, difficulty, seed and optional recentMonsters and allowManualFeatures.
- Variable encounter placement uses the established generated battlefield and preserves the warehouse/ruins pre-initiative start options. The usual classic Combat Lab can handle at most two foes, so its randomized entries select one or two based on the existing character level and do not mutate the underlying adventure.
- DM-confirmed NPC allies currently do not inflate XP budgets, because their level-equivalent and class feature power are not established. The mixed-party XP calculator is available for fully verified character levels.

## Monster roster and limitations
- 21 grounded SRD 5.2.1 profiles: the original Giant Rat, Bandit, Goblin Warrior and Goblin Minion, plus Guard, Giant Weasel, Cultist, Kobold Warrior, Blood Hawk, Skeleton, Zombie, Wolf, Giant Bat, Giant Lizard, Giant Badger, Boar, Warhorse Skeleton, Scout, Bugbear Warrior, Brown Bear, and Giant Hyena.
- Core HP, AC, CR, XP, weapon attacks, ordinary movement, initiative and saved tactical placement are available; existing pack tactics applies to relevant monsters. Some movement/vertical rules, grapples, conditions, poison defenses, multiattack, damage vulnerability, undead fortitude, charges, bloodied bonuses and rampages still require DM adjudication.
- All incomplete abilities are recorded as manualFeatures in the monster registry. The planner excludes these by default unless DM expressly enables them. Do not report all 21 as fully automated.

## NPC party foundation
- Up to three named, willing, DM-confirmed NPC combat allies (Guard, Scout, Bandit profiles) can be recruited in Player, saved and toggled active outside combat, healed with DM confirmation and dismissed.
- In the existing tactical encounter, active allies receive physically legal connected deployment squares, independent NPC initiative, AI/DM-controlled action turns and current HP, and retain their HP after combat. No second combat engine.
- NPCs are not full PC character builds and must not be claimed as such. Next: class sheets, narrative recruitment, companion personality/AI, rest/recovery, spells and inventory, per-level progression, fair NPC-level encounter budgets.

## Verification requirements
- Focused unit: encounterPlanner2024.test.ts, partyAllies.test.ts, encounterDirector.test.ts and combatLab.test.ts.
- iPhone: class-playtests.spec.ts recruit/save/reload, shell.spec.ts random encounter and deployment.
- Tier 2 release: full exact-SHA build, TypeScript, Vitest, iPhone browser shards, evidence uploads, Vercel READY and protected non-forced foundation fast-forward.

Sources: https://www.dndbeyond.com/sources/dnd/br-2024/dms-toolbox
https://www.dndbeyond.com/srd
https://www.warfrontgames.com/dnd-5e-monsters/2024


## v32 follow-up: automated creature tactics and NPC party playtest (November 29, 2026)

### D&D 2024 monster effects implemented
- Existing unified tactical encounters now initialize all verified monster and NPC ally resistances, vulnerabilities, immunities, and condition immunities from the 2024 SRD registry. Immunity prevents damage, resistance halves (round down), vulnerability doubles, and simultaneous resistance/vulnerability cancel. The shared damage log distinguishes resistance, immunity, and vulnerability.
- Wolf Bite knocks eligible Medium-or-smaller targets Prone on a verified hit; Brown Bear Claw does the same to Large-or-smaller targets. Bugbear Warrior Grab applies Grappled with escape DC 12, using existing contested escape mechanics. Pack Tactics does not count incapacitated allies.
- Scout Multiattack grants two Shortsword/Longbow strikes of the NPC's choice; Brown Bear Multiattack grants exactly one Bite and one Claw. Both use the existing action economy, saved turn state, target checks and attack resolution. Third or illegal follow-up attacks are rejected, and remaining attacks reset on the NPC's next turn. The tactical DM prompt supports explicit verified weaponName choices.
- The Boar's Bloodied Fury Advantage and Blood Hawk's higher Beak damage against Bloodied targets now resolve from authoritative current HP.
- Zombie Undead Fortitude now rolls a logged Constitution saving throw on otherwise lethal non-Radiant, non-critical damage, with DC 5 plus damage and +3 Con. On success the zombie remains at 1 HP. This is triggered only if the zombie had positive HP before the damage, avoiding duplicate saves after already reaching 0.
- Unsupported special traits remain on manualFeatures and are excluded by default from the safe encounter generator: climbing, flying, burrowing, certain charges, special moves, remaining spell/poison components, etc. Do not mark those as fully implemented.

### Direct party playtest loop
- Player → Companions → Generate party practice encounter offers Low/Moderate/High difficulties and three existing environments (Warehouse/Roadside/Ruins). It uses seeded encounter variety, previously seen enemy history, and only monster profiles with no unresolved manualFeatures. A save of the proposed encounter prepares an existing Adventure tactical battlefield with pre-initiative placement.
- Up to three active healthy Guard, Bandit and Scout NPC companions join the existing deterministic tactical engine, not the old solo practice screen. practiceEncounterBridge explicitly refuses to convert active-party scenes to the two-opponent classic screen.
- The official per-character 2024 XP budget table remains unchanged. For NPC combat support only, a **provisional house-rule testing allowance** adds Guard/Bandit 25/38/50 XP to Low/Moderate/High and Scout 50/75/100 XP respectively. Only active healthy recruited NPCs count. This is not a DMG-equivalent level, not full PC companion advancement, and must be recalibrated with real playtests.
- Companions retain independent HP, turns, status and combat profiles. They are not yet class-built level 1–3 companions, do not advance automatically, and do not have independently automated full spellbooks, equipment, rests or recruitment dialogue. These remain the next milestone.

### Verification and rules references
- Focused Vitest: tacticalCombat.test.ts, partyPracticeEncounter.test.ts, encounterPlanner2024.test.ts, partyAllies.test.ts, practiceEncounterBridge.test.ts and related combat tests.
- iPhone Playwright: imported Rogue recruits Scout, prepares a moderate warehouse battle, opens Adventure, rolls initiative, confirms Scout is allied and retains the unified tactical engine; original recruitment test retained.
- Tier 2 requires exact-candidate full GitHub Actions CI (unit, TS/build, four iPhone Chromium shards and artifacts), exact-SHA Vercel READY and non-forced expected-SHA foundation fast-forward.
- SRD sources: https://www.dndbeyond.com/sources/dnd/br-2024/creature-stat-blocks and https://www.dndbeyond.com/srd


## All 12 core 2024 classes available as player-selected NPCs (November 29, 2026)
- Character classes: Barbarian, Bard, Cleric, Druid, Fighter, Monk, Paladin, Ranger, Rogue, Sorcerer, Warlock, Wizard. Each has a distinct level-1 NPC combat kit in src/game/npcClassKits.ts, using the established class registry as its class list.
- Player chooses which named NPC and class to invite. No automatic party filling or recruitment: DM-confirmed willingness and a direct player click are required. Three slots; active status and dismissal remain player-controlled outside combat.
- Saved NPC identity now includes class, level 1, validated class profile, and independent HP. The shared tactical engine uses that class kit's initiative, HP, AC and basic weapon attacks. The established party practice route retains the shared multi-actor encounter engine.
- Initial combat kit support is NOT complete class implementation. Full 2024 spells, class features, subclass resources, independent equipment, advancement and true narrative recruitment are not yet available for these NPCs. Each kit lists absent features in the Player screen so a caster cannot be falsely represented as an operational full spellcaster.
- Provisional encounter support remains a playtest heuristic, mapped by class kit to guard/scout/bandit analogues. It is not RAW 2024 XP party budgeting.
- Validation: all-class identity/storage/unit tests, original companion and combat regressions, iPhone recruitment and party encounter tests. Gameplay/persistence means Tier 2 full CI required before release.


## First-wave level 1–3 class NPC combat actions and narrative invitations (November 29, 2026)

- All twelve class NPC kits remain grounded in src/game/npcClassKits.ts. A DM-approved advancement from level 1 to 2 and then 3 raises hit points using fixed hit die growth plus a +2 Constitution modifier. NPC advancement never occurs automatically. Validated resource usage is saved with each companion and preserved across combat; long-rest resource resets require an explicit DM-confirmed action in Player > Companions.
- Supported class actions are deliberately bounded: Barbarian Rage (physical resistance and +2 applicable melee damage), Fighter Second Wind and level-2 Action Surge, Bard Bardic Inspiration to other NPC allies and Vicious Mockery, Cleric Sacred Flame and healing spells, Druid Produce Flame and healing spells, Monk Martial Arts bonus Unarmed Strike, Paladin Lay on Hands and level-2 Divine Smite, Ranger free Hunter’s Mark and weapon damage, Rogue Sneak Attack on eligible weapon attacks (increases to 2d6 at level 3), Sorcerer Fire Bolt, Warlock Eldritch Blast, and Wizard Fire Bolt. Healing Word and Cure Wounds use 2024 2d4 and 2d8 base healing. Class actions are validated in the existing DM tactical command path. Spell and class-use counters persist to the party roster at encounter completion.
- FIRST-WAVE LIMITATIONS: Complete 2024 prepared spells and level-two spells, subclasses (level 3), most Channel Divinity and Focus techniques, Wild Shape, full Rage maintenance, Ranger concentration damage saves, caster concentration protection, full class starting equipment, caster target choices for Bardic Inspiration targeting the player, and many class-specific actions still need mechanical implementations. The initial kit is not a claim of complete 12-class PHB parity. NPC combat decisions remain DM-directed; party membership remains player-directed.
- NPC recruitment through adventure dialogue: the server may return an optional bounded npcRecruitmentOffer only for a named, willing NPC of one of the 12 classes and only if slots remain. The app saves the offer as pending; the actual character never joins from narration alone. The player must press Invite to party or Decline in Adventure; acceptance uses the existing three-slot, named NPC recruitment validator. On every DM request, the current party roster and levels are supplied as authoritative context; no forced companions or automatic slot filling.
- Tests: npcClassActions.test.ts, npcRecruitment.test.ts, dm-npc-invitation.test.ts, existing encounter/companion/character cases. iPhone Playwright checks narrative Decline/Invite, level 2/3, rest-resource confirmation, and existing tactical recruitment. Tier 2 gameplay/persistence/DM API release gate mandatory.
- Rules verification: https://www.dndbeyond.com/sources/dnd/br-2024/character-classes and https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions.


## Level 1–3 NPC spells, rest recovery and focused class mechanics (Nov 29, 2026)

This batch extends the verified early-level repertoire; it does not turn NPCs into fully generated player character sheets. Development campaigns are disposable, but unrelated repository worktrees are preserved.

- Added bounded tactical npc-spell actions selected by the DM only on the active companion's turn: Magic Missile (Wizard/Sorcerer L1+, three 1d4+1 darts), Guiding Bolt (Cleric L1+, 4d6 Radiant and one-use attack advantage), Shatter (Bard/Sorcerer/Wizard/Warlock L3+, a 10-ft sphere with Constitution saves, half damage on successful saves and friendly fire), Lesser Restoration (Bard/Cleric/Druid L3+, Bonus Action, removes an eligible condition), and Misty Step (Sorcerer/Warlock/Wizard L3+, Bonus Action, legal landing square within 30 ft). The DM cannot invent other prepared spells.
- Spell slot enforcement: 2024 progression for first three full-caster levels and Warlock Pact slots; level-two spells unlock at L3; only one spell slot can be expended per turn, including existing class-action spells. Effects use real dice and the shared combat engine.
- Added Cleric Divine Spark (Channel Divinity, healing or radiant damage with a Constitution save), Monk Patient Defense (Focus Point, bonus Disengage plus Dodge), and Sorcerer Innate Sorcery (Bonus Action, twice per Long Rest, spell attack advantage and +1 spell DC for 10 combat rounds). Not all subclasses or Metamagic are implemented.
- DM-confirmed Short Rest recovers expended Monk Focus Points and Warlock Pact slots, one Fighter Second Wind, Cleric Channel Divinity, or Druid Wild Shape charge. Other spell slots and long-rest powers stay spent; existing Long Rest clears companion class-use counters.
- Outstanding: level-three subclasses, flexible spell preparation and spellbooks, NPC concentration-break saves, full Wild Shape forms, and remaining class features and out-of-combat class interactions. Do not claim complete 2024 parity.
- Relevant tests: src/game/npcSpellcasting.test.ts, src/game/npcClassActions.test.ts, tests/e2e/class-playtests.spec.ts. Tier 2 required for gameplay, persistence, and DM/API changes.
- Rules references: https://www.dndbeyond.com/sources/dnd/br-2024/spell-descriptions and https://www.dndbeyond.com/sources/dnd/br-2024/character-classes

