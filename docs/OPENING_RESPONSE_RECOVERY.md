# Opening response validation recovery — December 13, 2026

Observed live incident: user-facing opening failure reference `092915e34ff9` on the foundation deployment. The Vercel function log recorded `providerStatus:completed`, `stage:provider_validation`, and `provider_invalid_narration`. Provider completion therefore did not imply valid structured narration. No campaign scene was saved.

The varied-opening release introduced 2–3 structured opportunities but had retained a `max_output_tokens` budget of 1700 for all calls. The repair now raises **only opening** budget to 3200, requests a JSON object response, asks for short complete structured paragraphs rather than a duplicate `narration` mirror, and retains the campaign-specific opportunity specification.

For opening requests **only**, a complete valid JSON object with an authentic narration string can be normalized into safe ordered narration segments when the model omits or mangles those segments. Valid segments are preferred to a conflicting redundant text mirror. Non-opening DM actions remain strict and can never be normalized through this fallback.

When the first opening is still malformed (e.g., invalid JSON), the server may perform **one bounded recovery request** with the saved character/location and concise constraints. A successful recovered response must pass the same parser before use. A second failure returns a retryable error; neither attempt creates an automatic shop visit, accepts a job, mutates inventory, commits a quest, or bypasses normal action validation. The diagnostic log includes a short validation reason but **never** includes provider output or credentials. No new character or campaign is needed; retry the saved opening.

Verify via targeted parser tests, both single-attempt and recovery server tests, existing nonopening refusal/incomplete-response cases, iPhone opening regressions, and the mandatory exact-SHA Tier 2 full release gate.
