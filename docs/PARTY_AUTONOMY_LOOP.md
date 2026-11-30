# Four Keeps — independent four-member NPC decision loop

This batch deepens the existing one-PC-plus-three-NPC party without issuing tactical standing orders or replacing the original combat engine.

## Tactical decision context

- The client derives a **read-only, active-turn NPC decision brief** from the actual saved combat engine. It includes current HP/conditions, remaining action/bonus action/movement, ammunition, available spell uses and class resource counts, known weapon profiles, distance to living threats, and wounded or unconscious nearby allies.
- For recruited NPCs, the brief includes the current class/subclass, preferred role, saved temperament (when customized) and existing world NPC identity. It is **not** a gameplay modification or authority to take any unverified action.
- The DM API accepts only a small sanitized decision brief for the exact active actor ID; mismatched turns are dropped. It uses current verified class actions and tactical commands. No invented spells, success rolls, damage, bonus attacks, resource replenishment, or perfectly optimized AI.
- The player continues to control only the PC. NPCs, including recruited companions, are DM-controlled, and the existing iPhone tactical UI already advances NPC turns automatically. All decisions pass through `executeDmTactics` and the established attack, movement, spell, and action-economy checks.

## Interaction and continuity

- The normal DM request, opening, checks, rest discussion, and post-combat follow-up now include a bounded companion presence and history brief from saved campaign data.
- Traveling conscious NPCs can occasionally volunteer observations, offer a relevant skill contribution, discuss quests, disagree, or react to combat. Any skill outcome must use a verified check; narration cannot automatically succeed.
- Reserve companions are not treated as physically present. History can refer to past events, including former companions, but cannot fabricate present participation or alter relationships without an established story event.
- Companion identity is drawn from the existing world NPC ledger. Temperament influences possible decisions without erasing established personality or providing combat modifiers.

## Regression coverage and limitations

New tests exercise a four-character encounter through the original healer action, live-turn brief production, resource/positioning facts, player-agency protection, server sanitation, and truthful recent party events.

The DM remains a language-model adjudicator for narrative and tactical preferences. It can make imperfect or situational choices; this batch does **not** guarantee complex autonomous pathfinding plans, complete 2024 NPC subclass kits, or a fully simulated relationship system. Those remain future improvements.
