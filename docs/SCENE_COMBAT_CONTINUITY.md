# Unified exploration-to-combat scene lifecycle (v44 follow-on)

## Authoritative geography

A mapped physical room has a stable `explorationScene.id`, a validated
`battlefield`, a player square, persisted openings, features, and NPCs.
Combat is a state transition **within that location**, not permission for the
Dungeon Master to generate a replacement room.

`proposeCombatInScene` (src/game/sceneEncounterTransition.ts) processes a
validated DM response transactionally:
1. Apply the explicit noncombat scene directive to the *working* campaign.
   A DM can introduce a scene and propose combat in the same response.
2. Reject an unresolved triggered trap, inconsistent map or opponent, or
   conflicting pending encounter before any campaign save.
3. Use `proposeAdventureEncounter` to create one verified battle. Existing
   scene geometry and square are canonical when a map is visible.
4. Persist `pendingEncounter.sceneId`, then `encounterSceneId` when the
   player enters the fight. Both identifiers are optional for compatibility
   with older campaigns and unmapped battles.

A matching established `warehouse-vermin`, `roadside-bandit`, or
`ruins-goblin-scouts` scene retains the original deterministic generated
enemy placements, saved furniture/doors, current player square, and a
single “Current explored position” entry. A custom combat scenario may
use an existing custom scene only if the entire saved physical geometry
matches exactly; tactical actor profiles/positions must be validated.
If the narrative genuinely moves somewhere else, the DM must explicitly
hide the old scene before proposing an unrelated map. A mismatch fails
before saving, leaving the original action available for retry.

The game **does not** convert a movement tap, ordinary narration, or a
quest description into automatic combat. The existing deterministic initiative
and action engines remain authoritative.

## Both combat interfaces remain supported

The existing classic combat engine remains the original solo-Rogue path;
`restorePracticeEncounter` carries the scene ID into the classic session,
and `syncSceneWithCombat` preserves the room and legal player position.
The original map is displayed with a “Continue from your explored position”
cue rather than pretending the character entered an unrelated battlefield.

Parties and other classes retain the shared tactical engine:
`startTacticalEncounter` carries the same scene ID and
`finishTacticalEncounter` synchronizes the verified map and player position
back to exploration after settlement. Unknown/unrelated encounters do
not mutate the scene. A completed classic fight allows the saved exploration
map to reappear, while keeping the completed fight's recap available.

## Compatibility and verification

- No destructive campaign migration and no replacement of original
  journal text, scene features, known NPC IDs, quests or inventory.
- Old pending warehouse-rat encounters recover conservatively from
  the saved scene where possible, without regenerating its geometry.
- Unsupported mismatched combat proposals fail visibly and leave
  the saved action intact; there is no silent new-room fallback.
- Unit regressions cover same-turn scene creation, changed openings,
  solo/party combat entry, return to exploration, legacy recovery,
  custom maps, mismatches and serialized campaign validity.
- iPhone Playwright covers a same-turn warehouse proposal, exact map
  and square continuity, save/reload, and classic initiative.
- This work is Tier 2 and needs exact-SHA CI, mobile evidence, Vercel
  READY and protected fast-forward before publication.

This release does not replace the existing two supported combat engines,
generate arbitrary unscripted enemy statistics, or claim that every map
art asset is visually identical across exploration and combat.
