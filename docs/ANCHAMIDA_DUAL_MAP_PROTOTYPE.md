# Anchamida dual-map portrait layout prototype

Candidate foundation: verify ancestry to feat/clean-app-shell before publication.

- The existing Four Keeps title/hamburger menu is preserved.
- World map and Dasahi local map are independent 4:3 frames stacked vertically
  in the existing Map tab main scroll host (CSS override rather than a second
  nested scroll container).
- Both maps are explicitly schematic SVG placeholders, not new final artwork.
  The original 2:3 Anchamida world image is NOT treated as 4:3 or distorted.
- Dasahi is selected and its local frame is open at first view to let the user
  evaluate the requested two-map arrangement immediately.
- Single tap on a location selects it; tapping selected Dasahi exposes its
  subsidiary map. Only Dasahi has a lower frame at this prototype stage.
- Each pane has independent 1×–2.5× camera state; two-finger gesture tracking
  supports pan/zoom, while one-finger vertical page scroll is retained.
- The lower local map has illustrative Harbor, Market, and Citadel markers,
  which are NOT authoritative game locations or campaign discoveries.
- No travel UI, no open-map button, no zoom/reset toolbar. Campaign discovery
  data is read-only. Other map sections and combat engines are unchanged.
- Test with `CI=1 npx playwright test tests/e2e/anchamida-dual-map.spec.ts`,
  TypeScript and build. The previous map regression in shell.spec.ts references
  removed legacy zoom controls and will require replacement when retiring the
  old interface in the full integration suite.

Next: review prototype on real iPhone, adjust vertical spacing; then design the
new 4:3 Anchamida map art and establish coordinate registration.
