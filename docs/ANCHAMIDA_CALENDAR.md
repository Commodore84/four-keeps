# Anchamida calendar (approved Four Keeps v35)

A campaign's **existing** `elapsedMinutes` is the single authoritative in-game time source. It does **not** advance with wall-clock time. The visible Adventure header shows the date and one of four **six-hour** watches, never a running clock.

The game epoch begins at **Firstlight, 1 Frosthold, Year 472 of the Concord**. There are twelve 30-day months (360 days/year), seven-day weeks (weekday names not established yet), and three months per season:

| Winter | Spring | Summer | Autumn |
| --- | --- | --- | --- |
| Frosthold | Rainmoot | Brightmere | Emberleaf |
| Rimeveil | Bloomtide | Goldfield | Duskmere |
| Thawmark | Greenmantle | Harvestmere | Hallowfen |

The four watches, in sequential six-hour segments of the campaign day, are **Firstlight**, **Highsun**, **Eventide**, and **Nightwatch**. No separate afternoon watch or absolute hour-minute clock appears to players.

The four shared seasonal holidays (regional customs can vary):

- **Hearthwake**, 15 Rimeveil — community fires, shelter, remembrance
- **The Greening**, 15 Bloomtide — planting, new beginnings, blessings
- **The Grand Fair**, 15 Goldfield — trade, crafts, performances and games
- **Veilfall**, 15 Duskmere — lanterns, masks, remembrance

Travel, rests, rituals, and other deterministic mechanics retain their existing minute-based rules. For ordinary actions, the DM can return optional bounded `timeAdvanceMinutes` (0–1440), which the game commits only for completed turns without pending checks, travel, combat, or clarification. Narration cannot move the clock by itself. This prevents two competing clocks and double-counting travel or rests.

The date is a read-only persistent Adventure header display, with tap-to-expand month and holiday details. The player cannot manually change the calendar. When introducing biome/weather variation, do not assume shared dates imply identical conditions everywhere.
