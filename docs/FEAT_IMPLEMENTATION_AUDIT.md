# Four Keeps — 2024 feat implementation audit

Audit baseline: `feat/clean-app-shell` at `7dcfbc4`; ordinary-weapon follow-up development from this baseline is tracked separately. This is a **functionality audit**, not a claim that a feat is working just because its name appears in a menu.

## Summary

The 2024 Player's Handbook contains 75 feats across four categories: Origin, General, Fighting Style, and Epic Boon. Four Keeps currently lists **41 General feats** and **12 Epic Boons** in `src/game/creationFutureFeats.ts`; `src/game/creationOrigins.ts` permits **12 Origin selections** (Magic Initiate is split into three spell-list choices); class rules contain Fighting Style selections. The presence of a list entry is **not** proof of a working feat.

### Three independently tested milestones

1. **Selectable:** the feat can be granted through an actual legal background, class feature, or level-up; prerequisites, repeatability, choices, ASI, and saved provenance are enforced.
2. **Effective:** the earned feat changes all relevant character statistics, skill/attack/save checks, damage, initiative, resource uses, and action/reaction options when the rules say it does.
3. **Verified:** it has automated positive, negative, persistence, repeat-use, level-up, and iPhone interaction tests. DM-adjudicated effects must be identified as such rather than automatically granted.

A feat is **complete only at milestone 3**. Source text and an unimplemented feat choice do not count.

## Verified and partially verified starting points

| Feat or mechanism | Implementation evidence | Assessment |
| --- | --- | --- |
| Dual Wielder (2024) | `src/game/companionEncounter.ts`, `ordinaryWeaponCombat.ts`, `unifiedLightNick2024.test.ts`, `quickDrawThrownRogue2024.test.ts` | Enhanced Dual Wielding and Quick Draw weapon handling have focused tests; attack-by-attack Quick Draw follow-up is being finished in the current weapon milestone. Its feat acquisition and prerequisites need broader character-builder testing. |
| Two-Weapon Fighting (Fighting Style) | `src/game/companionEncounter.ts`, Light/Nick and Rogue tests | Bonus damage for verified extra attacks works; full Fighting Style category remains unaudited. |
| Skill Expert (General) | `src/game/importedLevelUp.ts` and level-up tests | Explicit supported skill proficiency/expertise choice; audit other character creation and level-up paths before declaring the feat complete. |
| Elven Accuracy (legacy, requires approval) | `src/game/companionEncounter.ts` and imported feat gates | Specific combat reroll support; legacy eligibility and every class/advantage interaction still require broader verification. It is **not** a 2024 PHB feat. |
| Tavern Brawler (Origin) | `src/game/companionEncounter.ts` improvised-weapon proficiency and 1d4 behavior | An implemented component, not a full audit of its unarmed damage, reroll, push, and related effects. |
| Ability Score Improvement | `src/game/importedLevelUp.ts` | Supported independently of the broader General feat catalog. |

**Important acquisition limitation:** `src/game/importedLevelUp.ts` currently rejects most General feats because their choices or gameplay mechanics are unsupported, while explicitly handling ASI, Skill Expert, Dual Wielder, and the compatible approved legacy Elven Accuracy path. Do not label the General feat roster as playable.

**Modeling issue:** `importedEarnedFeats.legacyApproved` is used as the effectiveness gate for some 2024 feat benefits, including Dual Wielder. A future unified feat-grant model should distinguish *2024 feat acquired and enabled* from *legacy feat separately approved*; migration must preserve existing saves.

## Not yet certified as fully implemented

**Origin:** Alert, Crafter, Healer, Lucky, Magic Initiate (three spell-list selections), Musician, Savage Attacker, Skilled, Tavern Brawler, Tough. Audit background grants, training, initiative, charges, rests, spells, crafting, HP and mechanical triggers against the 2024 rules. Do not assume that a visible Origin selection produces its effects.

**General combat and defense:** Charger, Crossbow Expert, Crusher, Defensive Duelist, Dual Wielder beyond the focused weapon integration, Grappler, Great Weapon Master, Heavy Armor Master, Mage Slayer, Mounted Combatant, Piercer, Poisoner, Polearm Master, Sentinel, Sharpshooter, Shield Master, Skulker, Slasher, Speedy, War Caster and related combat features. Cover attack/reaction timing, opportunity attacks, damage, movement, saves, immunities, free/limited uses, and class-feat intersections.

**General utility, skill, and magic:** Actor, Athlete, Chef, Durable, Elemental Adept, Fey-Touched, Heavily Armored, Inspiring Leader, Keen Mind, Lightly Armored, Martial Weapon Training, Medium Armor Master, Observant, Resilient, Ritual Caster, Shadow-Touched, Skill Expert, Spell Sniper, Telekinetic, Telepathic, Weapon Master. Cover prerequisites, training, choice prompts, spell acquisition, spell-slot use, resources, skills, checks and rest-based effects.

**Fighting Styles:** Audit Archery, Blind Fighting, Defense, Dueling, Great Weapon Fighting, Interception, Protection, Thrown Weapon Fighting, Two-Weapon Fighting, Unarmed Fighting and any style-specific selections supported in the class builder. Only focused Two-Weapon Fighting behavior is currently verified here.

**Epic Boons:** all 12 listed in `EPIC_BOONS` require an earned level-19 grant, complete resource/effect semantics, and level-19–20 regression tests. A selected name is not an implemented Epic Boon.

**Compatible legacy feats:** keep separate from the 2024 core rules; explicit DM approval, prerequisites, alternate species/lineage requirements and save migration are essential.

## Proposed development sequence

1. **Feat core / integrity:** central feat registry keyed by stable IDs, sources (background/class/level/legacy), category, prerequisites, repeatability, ASI, configurable options and character-grant persistence. Existing saved builds must migrate without granting unearned powers. Add a developer feat-test fixture for a level 1, level 4, level 11 and level 19 character, seeded resources, deterministic rolls and reset controls.
2. **Foundational Origin feats:** prioritize those affecting every class (Alert, Lucky, Tough, Skilled, Magic Initiate, Savage Attacker, Tavern Brawler), then healing/crafting/social uses. Verify short/long rest resets and level-up changes.
3. **Combat-feat engine:** attack/reaction hooks for General feats and Fighting Styles that share the normal 2024 weapon, damage, movement, cover, and resource engines. Do not create alternate combat renderers or attack resolvers.
4. **Other General feats:** spellcasting, skills, defenses, movement and DM-adjudicated abilities; test choice persistence and encounter/exploration interactions.
5. **Epic Boons and edge cases:** level-19 and level-20 progression, compatible legacy approvals, multiclass/feature intersections as supported, and comprehensive iPhone Developer mode playtests.
6. **Magic items:** integrate with the same proficiency, action, condition, stat, resource, attunement and feat-effect systems so bonuses and recommendations are not hard-coded approximations.

## Acceptance criteria for each feat

An individual feat cannot move to Complete until: eligible characters can acquire it; ineligible characters cannot; all sub-choices can be made and persist; real rolls/effects are applied and reset at the right moment; duplicate benefits cannot be fabricated; a reload preserves state; and at least one deterministic unit test plus a relevant user-flow test (when interactive) demonstrates the positive and negative behavior.

This audit tracks current observed implementation gaps; it is **not** a full source-by-source verdict that every listed feat is absent. Each feat should be checked against its official rules when its development batch starts.

## v33 focused implementation checkpoint (2026-11-29)
The historical audit above predates v33. A centralized feat registry now lists named 2024 and legacy feats with truthful support status. New functioning paths: Alert Proficiency Bonus initiative, Tough HP progression with legacy-save migration, selectable Skilled skill/tool proficiencies, Crafter nonmagical merchant discount and optional tactical Savage Attacker. Crafter and Musician choices are available, but fast crafting and rest-granted Heroic Inspiration are not yet functional. Existing Lucky, Elven Accuracy, Magic Initiate and Tavern Brawler mechanics remain as documented and partial where appropriate. The Developer Feat Lab is an ephemeral dice/ability test fixture, not an alternate combat engine or a way to grant live campaign feats. The rest of the Origin roster, General feats, Fighting Styles, Epic Boons and Magic Item rules still require implementation.
