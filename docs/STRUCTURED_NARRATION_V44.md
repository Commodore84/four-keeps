# V44 canonical narration contract

The provider must return a nonempty ordered `narrationSegments` array for every
AI DM turn, even if there is only DM narration. Each entry is either narration
(`{kind:"narration",text}`) or dialogue (`{kind:"dialogue",text,speakerRole,
speakerName?,speakerId?,revealsName?}`). Each speaking turn and intervening
narrative passage is a distinct entry. Text may contain paragraph breaks.

`api/dm-response.js` validates lengths, fields, speaker-role presence,
response completeness, and an optional legacy mirror before adjudication.
It derives the response `narration` by joining the ordered segments, rather
than treating parallel prose as authoritative. The API fails closed for
malformed outputs or contradictory persistent speaker IDs, without proposing
new gameplay actions from that response. There is no silent prose fallback
for **new** AI output.

The client resolves names from saved player knowledge and authoritative world
NPC records; unlearned identities retain their roles until the named
introduction is explicitly uttered and recorded in world updates. Saved
segments are marked `canonical:true`, and the renderer displays them
verbatim, without regex attribution. Existing v43 and older journal messages
lack that marker and retain the legacy compatibility presentation path.
Canonical journal segments and the existing known-name ledger survive
serialized campaign saves and reloads. No campaign migration is needed.

Risks/limitations: The provider is still asked for JSON via instructions,
not a fully schema-constrained OpenAI response format. Invalid output is
rejected explicitly rather than repaired with additional provider requests.
This avoids speculative or duplicated gameplay actions and extra latency.
Authenticated live-model behavior must be tested separately; mocked API
tests and iPhone Playwright do not prove the model reliably complies.
