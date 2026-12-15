# Four Keeps V46 — feature slices

## Runs 1–3 — Playstyle & Ambitions and baseline regression reconciliation (release candidate)
- Optional builder step after Future Levels and before Review.
- Player interests, character ambitions, adventure tone, optional content boundaries.
- Saved per character, editable from character builder, passed as non-binding narrative guidance to the DM.
- No recommendation algorithm changes or mechanical rewards.
- Backward-compatible with prior character drafts.
- Run 3 restored the pending action retry button, fixed the clarification replay action ID, and aligned obsolete browser tests with approved V45 interfaces and specialist shops.
- Release candidate 52223cc7569a56f10d7ab7e803eb47b278250b1a passed 1,508 unit tests, TypeScript, production build and all four Chromium iPhone shards (GitHub Actions run 49542191909).
- Vercel project intentionally skips builds unless commit message contains [deploy]; this release metadata commit satisfies that gate. Reverify this final release SHA before assigning the playtest alias.

## Run 4 — Personalized recommendations and builder feedback (release candidate)
- Existing merchant and magic-item recommendation engines now prioritize compatible items using per-character interests and ambitions; constraints and inventory logic are unchanged.
- Builder Review reuses those engines for equipment and magic-item previews, showing affordability/future acquisition and returning directly to Equipment, Spells & Features, Future Levels or Playstyle & Ambitions.
- Existing Future Levels projection is shown next to feedback. Build changes recalculate suggestions but are never applied automatically.
- Existing starting GP shop also shows build-aware recommendations; Magic Items links back to the saved character ambitions.
- 1,512 unit tests and all four Chromium iPhone Playwright shards passed on code SHA e1302dce751faf73079e2393b8f25dfbfce1e3df (run 49553320886). CI Chromium install no longer depends on unrelated Ubuntu Microsoft apt repository.
- This documentation-only release commit is marked [deploy]. Verify its exact-SHA CI before assigning the live playtest alias.

## Run 5 — Rules explanations and mechanical transparency (verified candidate)
- Four Keeps remains a continuous, open-ended D&D game; ordinary encounters resolve organically, with earned XP, rewards and persistent world state. No formal adventure-ending/epilogue feature or forced conclusion screen.
- Read-only, expandable Rules breakdown uses committed campaign data for pending checks (ability, proficiency/expertise, dice), historic roll equations, attacks, damage, spell saves, spellcasting/resources, and XP.
- Hidden DCs, enemy AC, historical bonus provenance and unresolved spell effects are never invented or adjudicated by AI. Older saves remain valid without migration.
- Available in Adventure, Journal (below sticky tabs) and expanded combat-scene controls. No new rules, purchases, rolls, data changes, or nested scrolling.
- Detailed source-by-source audit: docs/V46_RUN5_RULES_AUDIT.md.
- Candidate 3eb80836dcbd381365e12b162baeec83191fcfc3 passed TypeScript/build, unit and all four Chromium iPhone shards (Actions 49599015725). This [deploy] release-metadata commit must itself pass exact-SHA release CI before alias assignment.

## Next recommended scope
Field-test the Rules breakdown on physical iPhone, then address any specific gaps where the engine does not yet persist enough numerical provenance. Expand deterministic recording only when warranted by confirmed test evidence; retain organic ongoing play.

All initiatives are separate and must preserve previous mechanics, persisted campaigns and iPhone usability.

## iPhone header safe-area polish
- Shift standard adventure header contents down 6 CSS pixels, retain original /four-keeps-emblem.svg artwork, unchanged logo sizes and fonts, and increase bottom padding to avoid clipping.
- Compact combat/scene mode, launch screens and all gameplay remain unchanged.
- This release only adjusts iPhone header spacing; status-bar mode and current GitHub-to-Vercel workflow are unchanged.
