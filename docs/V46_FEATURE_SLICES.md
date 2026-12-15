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

## Next run — Adventure conclusions and epilogues
Provide meaningful, state-grounded adventure conclusions, lasting outcomes and optional epilogues without prematurely ending ongoing campaigns.

## Later run — Rules explanations and transparency
Expose mechanical reasons for rolls, modifiers, restrictions and consequences. Cite validated engine outcomes instead of allowing AI to invent rule results.

All initiatives are separate and must preserve previous mechanics, persisted campaigns and iPhone usability.

## Header emblem display repair — iPhone
- Replaced the overly detailed small-scale castle emblem with an unfiltered simplified vector at `/four-keeps-emblem-crisp.svg`.
- Landing, campaign, and in-game navigation references use the new URL to bypass stale installed-PWA caches; fonts and layout remain unchanged.
- Added a Playwright mobile check for header asset rendering and absence of SVG blur filters.
- Exact-SHA full release verification is required before updating the playtest alias; do not bypass CI.
