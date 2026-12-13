# DM exploration-versus-combat boundary

Physical scenes, including templates named after possible enemies, are NOT
combat encounters. A player's acceptance of a warehouse job, scouting,
investigation, searching cargo, or readiness to fight must continue as normal
roleplay/scene interaction unless somebody initiates genuine hostility.

The AI must set `combatStart:null` for peaceful exploration and may return a
`sceneAction:show` to display a persistent room without revealing enemies.
When the enemy actually attacks, the player attacks, or a genuine hostile
escalation initiates initiative, `combatStart` includes:
`{enemyName,templateId|battlefield,trigger:{kind:"player_attack"|"enemy_attack"|"hostile_escalation",detail:"specific immediate hostile event"}}`.
The trigger detail must identify what happened NOW, not mention an expected
future encounter, a rumor, or a quest lead.

For an imported character in exploration where combat is eligible,
`api/dm.js` rejects an untriggered combat proposal with HTTP 502. The client
retains the pending action for retry without committing world, scene, or combat
state. This cannot prove the model's declaration is true, but adds an explicit
validation boundary and stops silently treating a template as combat intent.

Crucially, `api/dm.js` now passes through a sceneAction of type `show` or
`hide` on a correctly triggered combatStart. Previously the API suppressed
ALL scene actions when combatStart was present, so the same-turn
exploration-to-combat transition implemented in the client never received its
scene. The existing transactional `proposeCombatInScene` owns the combined
transition and rejects mismatched geometry. Mid-combat scene movement or puzzle
actions are still not permitted.

Old campaigns and combat encounters are not destructively modified. The
new gate applies to new DM responses, not already persisted encounters.
Tests include noncombat exploration, rejected premature proposal, and a
same-turn actual rat attack with scene handoff.
