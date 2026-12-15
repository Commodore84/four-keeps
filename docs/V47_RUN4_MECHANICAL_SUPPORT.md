# V47 Run 4: audited progression support, first mechanically safe slice

Baseline: 245b6ac324f91cf87a86c9368e79709f302e51d8.

The existing imported player progression already includes deterministic Rogue levels 2–20, a partial Arcane Trickster path and limited Wizard / Warlock levels 2–4. Existing combat rules include Rogue level-five Cunning Strike and Uncanny Dodge, and verified encounter rules include class-level five Extra Attack for fighter, barbarian, monk, paladin and ranger. However, standalone Extra Attack checks alone are insufficient to claim any class's entire level-up implementation complete.

The pre-existing importedLevelUp accepted level-two advancement for nine classes despite missing complete class mechanics, and even accepted those classes' level-four ASI/HP without implementing intervening class features. This release closes that unsupported progression path. These classes retain XP and safe-rest eligibility but now show a clear blocked state and cannot be given partial mechanical levels via the player-facing command.

Verified mechanical advancement slots: Rogue 2–20, Wizard 2–4 (Diviner subclass and limited spells), Warlock 2–4 (Celestial subclass and limited spells); remaining nine classes creation only. This is a capability guard, not a claim all displayed Rogue high-level subclass mechanics are fully covered. Level five remains enabled only on the existing Rogue path. Additional level-five class development must be implemented in separate tested slices before lifting their caps.

The run preserves ongoing campaigns and backups, level-one creation for all 12 classes, party XP and encounter systems. Legacy saves with levels already earned are not downgraded. Player rest checks use the same capability contract; existing safe-rest workflow is unchanged. Candidate's unit/build/iPhone QA must all pass before deployment.

## Candidate verification
Candidate 3420e28f230da3b26ade60f86c6283f480220d13 passed the complete GitHub release gate in run 49674397508: Vitest, TypeScript/build and all four Chromium iPhone shards. This is a bounded mechanical-safety slice, not completion of all twelve classes through level five. The release-marker commit requires a separate exact-SHA workflow before promotion. The workflow does not run WebKit or physical-iPhone tests.
