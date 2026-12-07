# Four Keeps v43 — Companion Context Continuity

## Confirmed defect and fix
During Adventure requests, `partyInteractionBrief` supplied recruited, active companions with their classes, roles, custom temperaments, saved relationships, notes and recent events. The DM endpoint reduced that interaction summary to just `presentNames` and recent events. This made the dedicated conversation prompt treat distinct companions as interchangeable, even though their fuller identities were available in another part of the request.

- `/api/dm` now passes bounded `partyInteractions.presentMembers` derived **only** from the validated party roster and the existing world NPC ledger; the client cannot introduce or make an absent NPC speak by injecting a name into the interaction brief.
- `presentMembers` includes each present, conscious companion's name, class, preferred role, custom temperament (if configured), and established identity/relationship notes.
- An active companion's tactical `partyDecision` explicitly includes their validated established identity. These are tendencies and context, never commands or extra class abilities.
- Current tactical decision, the Table's advisory strategy, and current party state are placed ahead of accumulated quests and campaign threads in the bounded model context, to avoid crowding them out.
- The DM instruction directs distinctive, occasional, relevant character contributions without forcing them to speak, manufacturing a backstory, replacing player decisions, or changing any deterministic dice, actions, HP, inventory or resources.

## Verification
- `tests/dm-party-autonomy.test.ts`: distinct identities for three companions, absence of reserve or unconscious allies, direct active tactical identity, long quest records not displacing party context, and existing constraints.
- `tests/e2e/class-playtests.spec.ts`: deterministic four-person journey with an explicit end to the player's turn before waiting for three independent DM NPC tactical turns, preventing an initiative-order-dependent browser-test failure.
- Run full exact-SHA Vitest, TypeScript/build and four iPhone Playwright shards. This includes a serverless API change, so release only after CI success and a READY Vercel deployment, then confirm both aliases.

## Real-model test limitation
The named Vercel sandbox has no `OPENAI_API_KEY` or game access code. The focused tests mock the model. They verify actual request context and deterministic game mechanics, **not** subjective quality of real generated dialogue. A real-model playtest requires authorized access to the configured API; no key was retrieved, printed, copied or fabricated.

## Next step
In the live game, recruit three companions through the Adventure and observe how often they speak naturally, whether they respectfully disagree, and whether exploration and tactical choices use their motivations. File specific examples and improve the proven weak paths only; do not switch to faction systems or unnecessary campaign mechanics.
