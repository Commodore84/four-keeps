# Companion generation and temperament settings

Four Keeps supports **one PC and up to three independent, DM-controlled NPCs**. Campaign creation offers:
- **Recruit later (default):** preserve existing solo campaigns and normal, consent-based recruitment
- **DM-generated party:** reproducible surprise characters drawn from valid level-one NPC class kits, with varying class roles, names, and initial personality descriptions; the DM then portrays them in the adventure
- **Custom party:** specify three preferred primary roles (defender, support, damage, controller, specialist, or any) and an optional initial approach (DM decides, proactive, reactive, aggressive, cautious, methodical, improvisational). Classes and character identities are generated to match the selected roles; no user choice mandates an NPC's actions

Party creation occurs once before recruitment. Generated NPCs are established as consenting companions and have stable world NPC records. The seeded selection is deterministic for one campaign identifier, not an AI call at creation time. Every NPC is still DM-controlled and uses existing **partial** class features.

**Settings → Party & NPC temperament** offers each companion:
- **DM Default**, which uses the companion's established personality and current circumstances
- **Customize**, with three 0–100 dimensions: reactive ↔ proactive; cautious ↔ aggressive; cooperative ↔ independent

Temperament is a soft preference sent to the DM during conversation/encounters, never a player tactical command. It cannot grant bonus attacks, AC, damage, HP, spell slots, XP, extra turns, or skill proficiencies. Neither class composition nor personality automatically optimizes encounter difficulty. Previously stored standing orders are ignored by the new UI and DM; older save records remain loadable. Settings changes persist without rewriting NPC identities or stories.

Future work: broader companion personal arcs, dynamic recruitment preference suggestions after party creation, robust AI tactical decisions, and fuller level-three class features. Do not equate the generator's role labels with complete 2024 character sheets.
