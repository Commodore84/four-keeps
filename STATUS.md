# Development checkpoint

- Recorded: 2026-12-18
- Default branch snapshot: `6edc6ededa3467d9180521825775be612a77a7a1` (not a verified production SHA).
- Run 1 unified XP/party membership is unfinished. Reconciled checkpoint 98e277e943dc67eed24f3bbbf1acdb7dc58f596a; subsequent verification run 50398444572 was started, final result not checked here. Before release, verify current production alias and preserve newer iPhone layout work. Run 2 remains blocked.
- Guardrails: documentation only; CI changes proposed, not applied. No tests or deployments requested for this documentation change.
- Next: adopt these files on the active development branch, then implement targeted/full CI separation only when approved.

- Integrated development baseline: `d07fd0e66b13f0b59e2bf80fd739c2a0743c5779` (not a verified live SHA).
- Targeted workflow added; full workflows unchanged. No test run or deployment initiated. Existing XP verification was in progress at inspection; do not interrupt or repeat it.

## Run 1 resumption — 2026-12-18

- Latest recorded reconciled Run 1 implementation candidate: `98e277e943dc67eed24f3bbbf1acdb7dc58f596a`. Commit metadata confirms the unified XP/party ledger reconciliation, with changes to party allies, advancement eligibility, quest and encounter rewards, rested level-up, campaign/storage/backup and relevant tests. This is a candidate, not verified production or a completed acceptance result.
- Verification evidence: recorded [verification run 50398444572](https://github.com/Commodore84/four-keeps/actions/runs/50398444572) checked once. Checkout, Node setup and locked dependency installation succeeded. Full Vitest was cancelled; production build/TypeScript skipped; focused iPhone, Chromium and WebKit jobs cancelled. No failing assertion was reported by the job summary, and no passing full gate can be claimed. No new code changes or targeted test results this session; local checkout was blocked by repository authentication. Existing tests and gates were preserved.
- Remaining blocker: exact-candidate verification of permanent companion advancement, temporary companion separation, persistent XP/membership/advancement and departure/rejoin identity, equipment and resources. Cancellation is not a confirmed implementation defect. The recorded candidate has a `[deploy]` marker; do not rerun its release workflow as part of this no-deploy run.
- Next action: run the existing unified XP/party targeted tests against the candidate in a non-deploying runner (or authenticated local checkout), then correct only confirmed failures within the two-cycle limit. Retain full release gates for separately authorized release. Run 1 remains open; Run 2 not started; no deployment authorized or performed.
