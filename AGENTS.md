# Development guardrails

Default: Standard. Read STATUS.md first; if absent on the working branch, consult docs/usage-efficient-development:STATUS.md. These instructions are integrated on this development branch.

- Quick: narrow UI fix, relevant checks. Standard: one cohesive playable-first package, delivered in recoverable increments with affected tests and build. Full: explicit release/audit approval, all required regression gates. Never downgrade an already required gate.
- Read only relevant files/sections; reuse verified findings; batch related operations. Do not repeat audits or expand scope without approval.
- Check CI once per phase; if pending, return its URL and exact SHA. No polling loops, sleeps, or repeated successful logs. Inspect failed tests only. At most two corrective cycles per increment, then preserve progress and report blockers.
- Preserve all saved data, compatibility, security, existing behavior and test coverage. Never weaken assertions just to pass. Never deploy failing or unverified code.
- Use 402px as routine iPhone viewport; expand for responsive changes and required release gates. Keep research/network probes separate from ordinary QA where practical.
- Before release, verify actual production alias, candidate SHA and required checks. Avoid overlapping runs. Prefer automated gated publishing; do not manually poll builds.
- Update STATUS.md with SHA, completed work, evidence, pending gates and next action. Finish with a concise summary and one next step; do not auto-start it.
- Usage is not directly visible to the agent: no guaranteed percentage cap. Stop at the defined scope or retry limit. Ask before exhaustive work.

## Checkpoint work before usage runs out

- At the start of implementation, confirm the intended non-deploying `dev/**` branch and remote push access. Inspect local edits and the latest pushed checkpoint before restarting. Preserve any existing work. If pushing is unavailable, surface that early; do not assume local changes will survive the session.
- Work in small, coherent slices. After the first meaningful change, stage only intended files, run a quick diff/sensitive-file check, and commit and push a clearly labeled `WIP: unverified` checkpoint before time-consuming tests. Verify the remote branch contains the SHA. Never wait for a usage warning or the final reply to save the work.
- Include a short resume note in the WIP commit message: what changed, which checks passed or have not run, and the exact next step. Push again after targeted checks or before beginning another slice; save updated test evidence even if no further code changes were needed. Keep the final `STATUS.md` update required above.
- A pushed checkpoint is for recovery, not release. Never push secrets or unrelated files, force-push, use `verify/**` or a `[deploy]` marker for WIP, merge, deploy, or bypass release gates. If push fails, report which work remains local and the last verified remote SHA; do not claim the local work was backed up.

## Project testing policy (proposed)

Relevant Vitest files, build/type checks, affected Playwright spec at 402px. Full: exact-SHA Vitest/build, focused character checks, eight Chromium shards and required WebKit coverage on active release branch. Default-branch CI is older, single-job and opt-in; do not replace newer CI with it. Retain [deploy] rule; verify release marker before CI.

Targeted CI: manually dispatch `Targeted development QA` with an explicit test file. For full releases use the existing release workflows unchanged. Manual dispatch may require the workflow to exist on the default branch; until then use the equivalent commands locally or in an approved runner.

## Playable-first execution (approved 2026-12-18)

- Optimize for a usable Rogue campaign through level 11, not exhaustive subsystem completeness. Follow the six packages in ROADMAP.md; reuse existing functionality and defer nonblocking enhancements.
- Bundle related work into one Medium assignment; checkpoint each coherent increment using the recovery rules above. Instant coordinates status, documentation and prioritization.
- Use targeted checks for changed critical gameplay paths; carry nonblocking browser infrastructure limitations into integrated acceptance with explicit evidence gaps. Never waive mandatory release checks, data integrity, deterministic rules or compatibility. Stop for genuine gameplay blockers; do not automatically start the next package.
- No deployment without explicit approval. Full exact-SHA release gates remain unchanged.
