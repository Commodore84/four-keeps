# Four Keeps — Party Table continuity repair (2026-12-06)

## Implemented
- The separate out-of-character Table API retains **human user turns** from earlier messages in its bounded model dialogue context. Previously the server dropped them and passed only DM/companion replies, causing follow-up questions and strategy negotiations to lose the player's prior statements.
- Recruited, **active** companion players receive their established in-world role, relationship, and up to four saved character notes, plus class, preferred role, and custom temperament when configured. These details guide consistent player perspectives without inventing separate real-person names or backstories.
- Table dialogue remains clearly separate from in-world action, with only the DM and actual recruited companions allowed to speak; empty rosters still have only the DM.
- The previously agreed Table plan remains advisory in Adventure and tactical turns. No changes to combat actions, dice, recruitment, world state, or inventory.
- Table API clamps temperament values and bounds supplied context. No new network calls or new gameplay persistence schema.
- Updated API regression test covers remembered user history and world identity. Updated mobile Table browser test confirms the second turn receives the actual prior user statement and DM response, and existing persistence still works across navigation/reload.

## Next priority
Return to party recruitment and natural introductions, followed by direct companion participation in in-world dialogue, exploration and independent combat. Verify the end-to-end **Rogue plus three companions** journey. Do not introduce factions or unrelated progression systems.

## Release policy
The Table API and companion dialogue context changed. Verify exact-SHA full CI and all four iPhone shards with artifacts, require Vercel READY, then protected fast-forward and verify both application aliases. Preserve existing dirty worktrees and stop named sandbox after work.
