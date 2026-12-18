# Development guardrails

Default: Standard. Read STATUS.md first; if absent on the working branch, consult docs/usage-efficient-development:STATUS.md. These instructions are integrated on this development branch.

- Quick: narrow UI fix, relevant checks. Standard: one scoped change, affected tests and build. Full: explicit release/audit approval, all required regression gates. Never downgrade an already required gate.
- Read only relevant files/sections; reuse verified findings; batch related operations. Do not repeat audits or expand scope without approval.
- Check CI once per phase; if pending, return its URL and exact SHA. No polling loops, sleeps, or repeated successful logs. Inspect failed tests only. At most two corrective cycles per request, then report blockers.
- Preserve all saved data, compatibility, security, existing behavior and test coverage. Never weaken assertions just to pass. Never deploy failing or unverified code.
- Use 402px as routine iPhone viewport; expand for responsive changes and required release gates. Keep research/network probes separate from ordinary QA where practical.
- Before release, verify actual production alias, candidate SHA and required checks. Avoid overlapping runs. Prefer automated gated publishing; do not manually poll builds.
- Update STATUS.md with SHA, completed work, evidence, pending gates and next action. Finish with a concise summary and one next step; do not auto-start it.
- Usage is not directly visible to the agent: no guaranteed percentage cap. Stop at the defined scope or retry limit. Ask before exhaustive work.

## Project testing policy (proposed)

Relevant Vitest files, build/type checks, affected Playwright spec at 402px. Full: exact-SHA Vitest/build, focused character checks, eight Chromium shards and required WebKit coverage on active release branch. Default-branch CI is older, single-job and opt-in; do not replace newer CI with it. Retain [deploy] rule; verify release marker before CI.

Targeted CI: manually dispatch `Targeted development QA` with an explicit test file. For full releases use the existing release workflows unchanged. Manual dispatch may require the workflow to exist on the default branch; until then use the equivalent commands locally or in an approved runner.
