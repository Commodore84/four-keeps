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

## Next run — Personalized recommendations and build feedback
Use per-character interests and ambitions to prioritize *existing* equipment and magic item wishlists. Give reasons, indicate availability and constraints, and offer navigation back to relevant builder steps. Never auto-grant items or change selections.

## Following run — Adventure conclusions and epilogues
Provide meaningful, state-grounded adventure conclusions, lasting outcomes and optional epilogues without prematurely ending ongoing campaigns.

## Following run — Rules explanations and transparency
Expose mechanical reasons for rolls, modifiers, restrictions and consequences. Cite validated engine outcomes instead of allowing AI to invent rule results.

All initiatives are separate and must preserve previous mechanics, persisted campaigns and iPhone usability.
