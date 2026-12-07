# Four Keeps — Four-Person Party End-to-End Verification

## Goal
Validate the original requested experience: a Rogue adventuring with three *independently DM-controlled* recruited companions. This is a test-only and documentation-only batch. It does not alter gameplay behavior or introduce factions, quests, or additional navigation.

## New iPhone browser scenario
The scenario in `tests/e2e/class-playtests.spec.ts` uses deterministic, stubbed DM and Table responses (not live AI). It exercises:
1. Creating a Rogue campaign and receiving the opening.
2. Three sequential *narrative* recruitment offers for Mara (Cleric), Kell (Fighter), and Tess (Ranger), each including a reason for joining.
3. Explicit player acceptance for each, checking no party member joins before consent.
4. Campaign reload and resume, confirming all three active companions persist.
5. Table showing exactly three recruited players, optional introductions, and separate character voices.
6. Agreement on a Table strategy without advancing the Adventure.
7. Return to Adventure, checking the exact previously discussed strategy, three party members and in-world party-interaction context are supplied to the DM.
8. A proposed unified combat encounter with all three NPC companions on the battlefield.
9. All three NPCs independently taking DM-controlled Dodge/End actions in combat. The tactical request includes the previously agreed Table plan and the active NPC's decision brief.

## Interpretation
This test verifies **wiring and determinism** of the full party flow, persistence, roster, and rules-checked DM tactical action plumbing. Because the simulated responses are stubbed, it does **not** prove that real live AI will produce enjoyable, consistent personalities or robust social/exploration decisions over an entire campaign.

## Next development priority
Run actual Rogue playtesting with real DM responses and three companions, focusing on whether NPCs introduce themselves naturally, volunteer relevant observations, disagree plausibly at the Table, and independently manage their turns without being commanded. Fix specific observed defects, without inventing faction systems or unrelated features.

## Release policy
This commit only introduces tests and documentation; no runtime JS, CSS, game rules, or API code changed. Run exact-SHA full GitHub test suite and all iPhone Playwright shards; upon success, fast-forward the foundation while leaving live Vercel application deployment and aliases unchanged, because the published runtime bytes are identical.
