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

