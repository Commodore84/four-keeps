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
