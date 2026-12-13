# Four Keeps — specialist city merchants

Four Keeps major-city commerce is **location-bound and campaign-persistent**.
The old all-purpose city marketplace has been replaced in the four established
world cities, without converting the existing journal or altering player gear.

## City shops

| City | Shop categories |
| --- | --- |
| Dasahi | General Store; Adventuring Outfitter; Apothecary; Arcane Curiosities |
| Chasha'r | General Store; Adventuring Outfitter; Apothecary; Arcane Curiosities |
| Miwillia | General Store; Adventuring Outfitter; Apothecary |
| Ancolo | General Store; Adventuring Outfitter |

The outfitter buys/sells **weapons, armor, shields, and ammunition**.
The general store buys/sells ordinary goods, equipment packs, and provisions.
The apothecary buys/sells nonmagical healing/alchemical merchandise where
a shop exists. Ancolo's general store additionally stocks only a few basic
medicine items. The arcanist carries eligible arcane implements, not an
unrestricted magical-item or rare-reward catalog. Standard magic items and
quest-specific transactions retain their existing special rules.

Other settlement tiers, including the traveling trader, retain their
historical limited catalogs. The full-catalog legacy fixtures for other
unnamed locations remain backward-compatible; the four world cities do not
inherit that unrestricted city stock.

## Persistent identity, not fixed authored names

The AI DM invents an appropriate **unique shop name and proprietor** on
the player's first actual visit. A validated `merchantVisit` includes
`type`, `storeName`, `keeperName`. The server only accepts types present
in the city's known shop roster, rejects attempts to rename a previously
established merchant, and rejects direction-only requests that masquerade
as arrivals. The game persists identities in `campaign.merchantStores`
under stable city/type keys, and records the keeper as a world NPC and known
speaker. Names survive save/reload and return visits; they are deliberately
not shared across campaigns.

The DM's structured merchant context includes the active location, available
types, previously established names, and **only** the current shop's
authoritative merchandise/remaining stock. A visit cannot spend gold. The
player remains free to ask directions, explore, or visit another merchant
through normal Adventure dialogue. The browse affordance is optional and
appears only for an active, named shop. Mentioning another shop or item
category does not change the current merchant.

## Transaction boundaries and compatibility

`merchantCatalogFor` and `merchantForItem` determine the correct
specialist for each standard item. Cart preparation, deterministic purchases,
stock depletion/restocking, half-price mundane resale, and supplier ordering,
payment, and collection enforce those categories and the actual merchant
location. The wallet and inventory remain unchanged until confirmation.
Original cart persistence, quantity limits, pricing, capacity, equipped
item protections, and quest-magic-sale authorization remain intact.

Historical campaigns and stock ledgers are not rewritten. A legacy save
left in an invalid all-purpose city shop is shown a safe return-to-Adventure
screen. Such a campaign can continue and establish its current specialist
through the DM; old stock is not silently transferred to another shop.

## Verification

Tier 2: run affected deterministic item/merchant/API tests, a mobile browser
end-to-end flow through a named general shop and outfitter with save/reload,
the complete exact-SHA GitHub Actions build/Vitest/iPhone CI run, and an
exact-SHA Vercel READY deployment before protected fast-forward.
