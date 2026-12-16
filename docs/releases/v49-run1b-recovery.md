# Four Keeps V49 Run 1B — recovery

Recovery base: production `b0a32b268080600018b2f8f85ae9fcf7a473bdfa`, V48 preview `9a545bffd116d0a805d20a4dbeba62f67ffa220a`.

Verified fixes:
- Preserve the successful Ask DM reconnection confirmation after the reconnection panel closes; never replace the shared saved code unless the protected DM endpoint verifies it.
- Make the character-builder Build Steps shortcut target the actual step-navigation buttons, visible in the iPhone viewport, rather than the live summary.

QA: 1,536 unit tests in 163 files passed; TypeScript/Vite build passed; 13 targeted Chromium iPhone Playwright tests passed, including invalid access recovery, shared Settings access, sticky header, navigation, ASI forecasts, reload persistence, and starting-equipment shop. WebKit was attempted but not runnable in the Amazon Linux QA sandbox due to unavailable Ubuntu-specific shared libraries; physical iPhone Safari remains unverified. No campaign or character schema changes.
