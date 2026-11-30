# Four Keeps: four-character adventuring party (2026-11-29)

The intended active adventuring group is **one player character and zero to three named, consenting, DM-controlled NPC companions**. The cap of three NPC members applies to the saved roster, including reserves. No second player character or second combat engine is created.

## Implemented foundation

- Canonical party projection in `src/game/partyAdventure.ts`: player identity, all saved companion identities/classes/subclasses/HP, traveling roster, combat-ready roster and slot counts.
- Existing recruitment and approval persist NPCs. The Party panel now displays the actual 1–4-character group, including who is traveling, unconscious or in reserve. Inactive NPCs do not accompany the party into scenes or combat, and cannot be switched during an encounter.
- The original encounter engine places all three conscious traveling NPCs on legal squares near the PC and includes them in the existing initiative order and HP/resource persistence. Encounter planner uses only conscious traveling NPC support for its heuristics, without treating simplified NPC classes as additional full PCs for XP budget purposes.
- The DM receives sanitized roster data on openings, normal conversation, combat commands, skill-check resolution and rest requests. DM instructions require companions to remain independent and present while traveling, obey rules, respect player guidance, and never silently alter membership/resources. A fourth offer is rejected, even if a companion is in reserve.
- A completed player short or long rest also applies the existing class-specific resource recovery rules to traveling NPCs, without changing their HP or falsely granting additional player resources. Group NPC-only recovery remains available under Player → Companions with explicit DM confirmation.
- Added deterministic four-character combat and resource tests, DM roster/recruitment boundary tests, and iPhone persistence/party-management coverage.

## Intentional limits / later batches

- NPC class/subclass engines are partial through level 3. Skills and spells not explicitly implemented require DM adjudication rather than manufactured mechanical results.
- Companions are not additional player-controlled turns. The DM chooses their tactics within the original tactical action resolver, and the player can discuss or request tactics in conversation.
- Reserve members remain saved, but switching who travels is deliberately blocked during combat. Recruiting a fourth saved NPC requires dismissing an existing member; the cap does not create unlimited reserves.
- The 2024 NPC support profiles are heuristic and should not inflate the player party's official XP threshold computation as if three full character sheets existed.
- Automatic world-map companion token follow behavior, companion-specific relationships, advanced equipment and shared inventory, complete class feature sets, and sophisticated enemy AI are future work.
