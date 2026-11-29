# Four Keeps — Wilderness Travel Foundation (v32 session)
Rules references: D&D 2024 Basic Rules Playing the Game, Travel Pace, and DM's Toolbox, Travel Terrain and Extended Travel:
- https://www.dndbeyond.com/sources/dnd/br-2024/playing-the-game
- https://www.dndbeyond.com/sources/dnd/br-2024/dms-toolbox

## Implemented
- src/game/wildernessTravel.ts provides a deterministic 2024 rules engine for pace, terrain maximum, good-road adjustment, Survival navigation, getting lost, once-per-day foraging, ration accumulation, waterskin refill, elapsed time, forced march Constitution saves, exhaustion, journaling, persistence, and replay-safe stage IDs. Checks require recorded dice; the DM never silently changes results.
- The bounded saved wilderness field is optional for older campaigns. isCampaign validates loaded states.
- travelAdventure now accounts for time on known adjacent roads for normal DM-guided travel. Off-road navigation must resolve first; failures spend time without relocating the character. Verified completed stages never double-charge travel time.
- The compact WildernessTravelPanel is opt-in in the main Adventure view. An imported Rogue can explicitly start a local journey from Dasahi, avoiding silent relocation. The panel shows route distance, pace, terrain and DM-confirmed weather; optionally resolves off-road navigation and foraging; and warns/rolls Constitution saves for long days.
- Starter test-route fixture distances: Dasahi to local road junction 2 miles (Grassland); junction to nearby roadside ruins 3 miles (Forest). These are not new named Anchamida landmarks or official regional distances.

## Deliberately not yet automated
- Canon routes/mileage for all Anchamida regional destinations. Artistic atlas pixel spacing does not establish canon travel distances. Later, accept DM-approved routes/geometry and apply the same rules engine.
- Wilderness hazard damage/exposure, special weather encounter rolls, slower-party speed, mounts, ships, vehicles, special flying movement, multi-day route segmentation and complex campsite management.
- Existing provisions remain manually consumable through Consumables. Time is tracked, foraging adds owned rations and fills an owned waterskin within its real capacity; the app does not silently eat or drink.
- Weather is recorded as DM-established context. It does not silently apply invented health effects.

## Regression evidence
- src/game/wildernessTravel.test.ts: pace/terrain, road exemptions, navigation failure, DC, one forage attempt per day, supplies, forced-march saves, persistence and malformed inputs.
- src/game/adventure-session.test.ts and src/game/campaign.test.ts regressions.
- iPhone class-playtests: imported Rogue starts local travel, reaches the road junction, reloads, attempts off-road Forest stage and forages.
- Require full exact-SHA GitHub Actions build/Vitest/iPhone Playwright, browser evidence and matching Vercel READY before release.

## Release verification performance
- The first exact-SHA run 46255604811 timed out because file-level Playwright scheduling concentrated the class and shell playtests on two workers. The browser artifact recorded multiple timeouts and the job was cancelled at its 60-minute limit.
- CI now runs four fully-parallel iPhone shards with one browser worker per runner, following one unit-and-build gate. All four shards must pass and upload evidence.
- React Hooks fix: WildernessTravelPanel useState declarations are unconditional, including the forced-march confirmation state. This avoids Hook-order changes when a local travel session begins.

## v32 environmental exposure follow-up (2026-11-29)
- Extreme cold (0°F or below, exposed) uses a DC 10 Constitution save at the end of each exposed hour; extreme heat (100°F or above, exposed without drinkable water) uses DC 5 for the first hour and increases by 1 for each subsequent hour, as in the 2024 DMG.
- Actual travel requests record verified d20 rolls and apply a single Exhaustion level per failed save, combined with existing forced march Exhaustion and capped by the normal character condition rules. Medium/Heavy armor gives Disadvantage on heat saves when the equipped armor is owned; the iPhone travel panel rolls both dice.
- DM establishes whether exposure is real, drinkable water is accessible for the whole leg, or actual Fire/Cold Resistance or Immunity protects the traveler. These conditions are explicitly confirmed in the UI; weather labels are not inferred from biome. No water is silently consumed or created.
- Contiguous severe-weather stages carry unfinished minutes across leg boundaries using saved endMinute and priorExposureMinutes. Rest/other time advancement or a sheltered/water-protected leg interrupts exposure continuity. Replays and malformed saved records do not grant repeat effects.
- Non-extreme rain, snow and storms remain narrative context unless the DM calls for an applicable effect. Cover from natural and improvised shelter, heavy precipitation perception, strong winds, deep/frigid water, altitude, and broader vehicle/party hazards remain beyond this first pass.
- Regression: src/game/weatherExposure.test.ts, src/game/wildernessTravel.test.ts, and an imported-Rogue iPhone severe-weather travel, save/reload scenario in tests/e2e/class-playtests.spec.ts. Tier 2 exact-SHA full GitHub CI and READY Vercel preview required for release.

