# Four Keeps — Organic recruitment and party introductions

## Implemented
- NPC invitations retain an optional, bounded, DM-grounded reason for the companion's willingness to join.
- The invitation interface shows the reason before the human player chooses Invite or Decline. Neither the offered reason nor acceptance invents a new mechanical benefit.
- A confirmed acceptance enters the Adventure conversation as concise DM narration rather than a hidden system-only receipt. It includes the NPC's existing reason for joining, if supplied.
- Recruitment remains explicit: declining never changes party membership, offers never recruit automatically, and the existing three-companion limit and active-combat restrictions continue to apply.
- After an NPC joins, the separate Table interface can show a small **Meet the Players** prompt. It prefills an out-of-character introduction question but does not call the model or create dialogue until the user sends it.
- The existing Table participant roster continues to include only recruited active companions; established identity and conversation continuity are preserved from the previous release.

## Tests
- Unit tests cover invitation reason preservation, validation and narrative acceptance alongside existing consent/decline/party capacity checks.
- Focused iPhone browser recruitment flow tests offer, decline, re-offer, display of reason, explicit Invite, and persisted DM journal acknowledgement.
- Production build and TypeScript verified locally.
- Because recruitment alters campaign persistence and the DM API, the exact-SHA full GitHub CI with all four iPhone shards and READY Vercel preview is required prior to public alias reassignment.

## Next priority
Follow the four-player Rogue party goal. Test organic recruitment of three companions in a realistic campaign, Table introductions/disagreement, exploration and social contributions, autonomous turns, and a complete encounter. Do not expand faction mechanics.
