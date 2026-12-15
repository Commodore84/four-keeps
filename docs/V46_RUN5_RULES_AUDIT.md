# V46 Run 5 — Rules transparency audit

Scope: open-ended D&D 2024 campaign. No end-of-adventure state or mechanical rule changes.

## Evidence inventory

| Mechanic | Current deterministic evidence | Honest display scope |
| --- | --- | --- |
| Ability checks | `checks.resolveCheck`, saved `pendingCheck` dice and mode, character ability/skill proficiencies, journal roll equations | Show known dice, selected mode and *current pending* ability + proficiency/expertise calculation. Never infer old bonuses or hidden DCs. |
| Saving throws | `checks.savingThrowModifier`, stored journal equations, `lastSpellSave` for enemy spell saves | Display saved journal equation; for enemy spells show stored die, total, DC and outcome. No invented saving-throw modifier provenance for old saves. |
| Attacks | `combat.attack` with `d20`, `total`, `hit`, proficiency-aware `weaponSnapshot` | Show attack bonus arithmetic only if saved values reconcile exactly; otherwise display recorded total without conjecture. Never leak target AC. |
| Advantage/disadvantage | Stored check mode/dice and combat attack dice/flags | Describe recorded dice selection. Does not invent advantage sources if not recorded. |
| Damage | Saved weapon and Sneak Attack dice, damage modifier, total | Reconstruct only if exact sum matches recorded damage. Otherwise show total and missing provenance. |
| Spellcasting | `spellEffects`, concentration and recorded spell-slot usage | Show whether effects are active or await DM adjudication. Never assert an unrecorded spell succeeded. |
| Experience/rewards | `xpAwards`, campaign XP; `encounterRewardResolution` awards once by ID, contract payments claimed separately | Show last posted award and XP total. No invented loot, future XP, or automatic payment. |

## UI and persistence

- Collapsed by default as **Rules breakdown** inside Adventure, Journal, and expanded combat-scene controls.
- Uses only existing campaign data; no new saved fields, migrations, dice rolls, network calls, rule resolution changes or AI explanations.
- No nested scrolling in the component. The original castle logo, iPhone safe area, shops, equipment, combat mechanics and personalized recommendations remain unchanged.
- Known limitation: historical saves generally store final roll equations, not the full components or DC; no retroactive reconstruction is appropriate. Recorded critical damage may have special handling, so explain dice totals only if exact reconciliation passes.
- Follow-on work should enrich *new* engine event records with verified provenance if finer details are needed, without rewriting historic saves or relying on DM prose.
