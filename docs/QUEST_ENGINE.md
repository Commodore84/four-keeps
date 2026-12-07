# Four Keeps v42 — Quest & Campaign Engine Phase 1

A structured quest lifecycle is integrated into Campaign and the existing Journal. This does not add a navigation item.

## Implemented
- Persistent main, side, and companion quests with discovered, active, completed, failed, and abandoned states.
- Structured objectives, stable identifiers, optional known map-site linkage, contact, location, and offered rewards.
- DM questActions are bounded and applied only after completed ordinary Adventure turns or resolved checks. Pending clarifications, unfinished checks, combat and travel proposals cannot commit ordinary quest changes.
- Invalid action batches are rejected atomically. Source-action IDs prevent duplicate processing; closed quests cannot change and completion requires all recorded objectives complete.
- Known quest state is supplied to the DM with bounded context.
- The Journal has an integrated Quests section displaying progress; no manual quest completion controls.
- Optional promised gold of 1–500 GP requires a named giver and a location when the quest is discovered. A completed quest posts one payable claim to the existing validated quest-payment system; money is credited only when the player explicitly collects it. Duplicate collections do nothing.
- Non-gold treasure and XP are not invented by quest narration; these still require existing verified inventory/encounter mechanics.

## Scope limits
This phase does not automatically grant quest items or custom XP. Quest evidence comes from confirmed DM events/checks, not an omniscient mission-script evaluator. Map pins are attached only when their IDs have been discovered; unknown sites are not revealed. Existing historical campaign data is not migrated, and playtest campaigns remain disposable.

## Verification
- Unit: src/game/questEngine.test.ts, src/game/campaign.test.ts, src/game/encounterRewardResolution.test.ts
- iPhone browser: tests/e2e/quest-journal.spec.ts (persistence and Quests UI)
- Tier 2 full exact-SHA CI, iPhone shards, TypeScript/build, and Vercel READY required before foundation promotion.

Published in verified runtime commit `496daae524bd9176b02ad51d74433a1112570541` following successful exact-SHA GitHub CI run `47738550417` (all four iPhone shards) and READY Vercel deployment `dpl_S8r5aZwUspvHNpyF76y1i9aSVrkc`.
