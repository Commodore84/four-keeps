# Four Keeps — Known-Speaker Dialogue and Identity

## Player-facing rules
- A speaker caption shows **only** a name the player has learned. Do not append class, species, race, level, role, HP or other mechanics to a known character's name.
- Before an introduction, identify the voice by a meaningful **role** such as Merchant, Guard or Stranger. The model's private NPC name cannot be rendered as a known identity.
- Once the NPC explicitly says their full name and the DM records that NPC in worldUpdates.npcs, later speaking turns use that name. The NPC's role, location, relationship and notes remain in **Journal → People**, not repeated in captions.
- A named speaker label is **snapshotted in each Journal message**. Learning a name later does not retroactively reveal it in earlier dialogue.
- If the player has no knowledge of an NPC's name, a name present only in engine/world state is not surfaced by Journal → People or Journal memory recall. Existing legacy campaigns treat their prior World NPC ledger as already encountered when the new ledger is initialized, for compatibility. Recruited party members are always known.
- DM narration renders in ordinary prose. Every explicit speech turn renders in a consistent, visually distinct speaker block; multiple speakers alternate with narration in actual sequence.
- Unattributed speech remains narration unless an immediately previous, explicitly identified speaker can safely be inferred in a legacy narration paragraph. No speaker is invented.
- The Table remains separate from in-world dialogue.

## Implementation
- `api/dm.js` asks the model to return ordered `narrationSegments` alongside unchanged authoritative `narration`, and bounds/validates each segment. The segments represent the same text verbatim rather than separate facts or gameplay actions.
- `src/game/dialogueSegments.ts` verifies exact whitespace-normalized text equivalence, resolves names only against player-known NPCs, validates explicit introductions against their narration and world updates, and stores per-turn presentation segments plus the bounded persistent `knownNpcNames` ledger.
- `src/app/DMNarration.tsx` renders persisted dialogue segments and supports older prose with safely attributed legacy speech. The original progressive narration and tap-to-reveal behavior remain.
- `src/game/campaign.ts` validates the new optional Journal fields without invalidating old saves.
- Adventure opening, ordinary turns, adjudicated checks, post-combat and combat adjudication attach segments where available. Older provider responses without valid segments retain the legacy rendering path. The provider output-token ceiling was modestly raised for dual narration/segment output.
- Journal → People and grounded recall do not reveal engine-only, unintroduced names when a campaign has a known-name ledger.

## Verification
- `src/game/dialogueSegments.test.ts`: unknown role, explicit first introduction, known speaker afterward, persisted label snapshots, malformed/mismatched payload fail closed, no race/class in captions.
- `src/app/DMNarration.test.ts`: alternating legacy merchant narration and direct speech.
- `tests/dm-dialogue-segments.test.ts`: DM API validates and returns bounded, structured speaking turns.
- `tests/e2e/dialogue-speakers.spec.ts`: iPhone speech rendering, historical role vs named identity, unknown NPC hidden from People, Journal notes.
- Existing four-person party flow and full release checks must remain green before deployment.

## Limitations
Model-generated structured segments may be absent or malformed; the UI safely falls back to legacy narration. The server does not claim unknown NPC identities to the player. Historical raw prose without structured segments cannot always be attributed unambiguously. Real live-model dialogue quality requires an authenticated playtest; deterministic checks do not establish that all future AI text is perfectly segmented.
