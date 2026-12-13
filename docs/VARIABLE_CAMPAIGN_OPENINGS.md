# Varied, player-led arrivals in Dasahi

A fresh imported Anchamida character begins by **disembarking from a boat at Dasahi's public docks**. The landing is an entrance to the wider city, never a compulsory visit to a general store, quest giver, market or battle. No merchant name is established at the gangplank. The player must decide whether to find the market district, tavern, watch, notice board, interesting stranger, or something else. The DM describes the distance and intervening city, and a shop is entered only when the player deliberately travels there.

## Creative latitude

The opening uses stable, campaign-specific inspirational nudges for dock activity, civic tension and weather, derived from the campaign ID. These are **not facts** until the DM actually establishes them. A new campaign's palette and persistent opportunity ledger differ from prior campaigns, without altering Anchamida's map, the character's background or existing world canon. The DM may adapt or ignore any inspiration in favor of a more natural scene.

The first narration is three to five short mobile-friendly paragraphs, gives more than one avenue for exploration, and does not offer a repeated three-choice tutorial menu. The opening does not automatically advance time, start combat, request skill checks, commit money, accept quests or create merchants.

## Jobs and early difficulty

The DM is directed to establish **two or three** independent, campaign-specific job rumors:
1. **Modest:** a reasonable first job for a lone adventurer.
2. **Challenging:** higher stakes; clues and preparation matter.
3. **Formidable (optional):** substantially harder, with a companion needed before responsibly attempting the danger.

Each job rumor stores an ID, title, concrete lead, contact, district, risk and companion prerequisite. This is *not* a quest acceptance or guaranteed payout. A player discovers details through investigation or conversations after physically traveling into the city. The DM has room to invent different local work, conflicts, contacts and noncombat approaches. The old warehouse, roadside and ruins content remains available organically, but no longer forms the required opening list. Its fixed completion payments do not attach to new jobs.

The server validates proposed opening opportunities and exposes them as structured campaign state. Once recorded, the opportunity list is persistent through reload and later DM turns; a later AI response cannot silently replace it. Malformed or absent model-generated opportunities are not saved as false authoritative jobs; the DM is still instructed to improvise appropriately if no valid list was established. Old campaigns without the new field remain readable.

## Shop separation

Opening turns cannot create a named city storefront. The server filters merchant-visit actions at opening, and the client ignores such actions for the four established cities. A later, explicit visit causes the DM to name and persist the shop and keeper through the specialist merchant framework. Asking for directions never counts as arriving.

## Verification

Tier 2: deterministic opportunity validation and persistence, opening prompt characterization and campaign palette tests, mocked API request/response validation, iPhone simulated opening-to-inland-store flow, full GitHub CI with iPhone shards and uploaded evidence, exact-SHA READY Vercel, protected foundation fast-forward and verification of both aliases.
