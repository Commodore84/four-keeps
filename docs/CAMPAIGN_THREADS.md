# Four Keeps v42 — Persistent Campaign Threads and Consequences

## Scope
This batch connects the existing structured quest, NPC, place, and world-memory systems to durable story arcs. It does not replace world-state records or introduce a new navigation tab.

- Campaigns persist bounded `campaignThreads` and `campaignConsequences` with stable IDs and a record of processed action IDs.
- DM responses may create a thread, record one concrete consequence linked to an existing known NPC, place, or quest, and close or fail an open thread. The app applies these updates after world and quest updates so current subjects can be referenced.
- The DM receives the recorded threads and their most recent consequences in subsequent Adventure and resolved-check requests.
- Journal → Quests contains a compact, read-only Campaign Threads section.
- Malformed or duplicate actions are rejected; replayed action IDs do not add a second consequence; closed threads cannot be edited. Save validation bounds records and field lengths.
- No loot, XP, damage, allegiance thresholds, or other rules effects are granted through thread narration alone. The existing world NPC/place updates and validated quest/reward mechanics remain authoritative.

## Verification and release
Tier 2 because campaign persistence and DM/API changes are involved. A full exact-SHA GitHub verification run, four iPhone Chromium shards with uploaded evidence, a READY Vercel candidate deployment, and protected foundation fast-forward are required before publication.
Focused tests: `src/game/campaignThreads.test.ts` and existing campaign, quest, and world tests. iPhone regression: `tests/e2e/quest-journal.spec.ts` includes a saved thread, known NPC, consequence, reload, and Journal display.

## Limitations
Consequences are grounded narrative facts, not an autonomous simulation of NPCs or factions. No faction ranking system or companion personal-quest logic has been added. Those can build on this state later.
