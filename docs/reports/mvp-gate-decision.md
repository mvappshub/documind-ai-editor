# mvp gate decision

## decision

`continue`

## date

- 2026-02-14

## evidence used

1. `docs/reports/mvp-sprint-report.md`
2. `docs/reports/mvp-parity-report.md`
3. `docs/reports/mvp-gate-checklist.md`
4. parity artifacts in `.snapshots/parity/`

## acceptance checks

1. paged a4 workflow is usable: `yes`
2. header/footer/page numbering are stable: `yes`
3. parity quality is acceptable for mvp: `yes`
4. preflight is useful (not noisy): `mostly yes` (needs ongoing tuning)

## rationale

- MVP objectives for page shell and export parity are met at baseline level.
- Initial page inflation issue was resolved and fixture ranges now pass.
- Workflow is usable for draft -> paged preview -> print/pdf.
- Remaining work is incremental quality hardening, not architectural reset.
- Day 7 acceptance checklist for Gate G1 is documented and aligned with `continue`.

## if continue (next 5 actions)

1. Start top-3 preflight false-positive triage on real-user documents.
2. Track mitigations in M2 report updates.
3. Keep parity CI + stability gate as release gates for layout changes.
4. Add stronger PDF token matching for repeated short header values.
5. Add optional one-click safe fixes for orphan/widow cases.

Progress note:

- CI parity gate is now implemented and passing on current fixture set.
- Day 6 paged controls polish is implemented (presets + reset + compact settings panel).
- Fixture corpus was expanded from 5 to 10 docs and parity CI remains green.
- Manual visual checklist is complete for all 10 fixtures.
- Preflight noise tuning and long-fixture repeated performance sanity are complete.
- Full-corpus stability gate passed (`REPEAT_COUNT=3`) with no unstable fixtures.
- PDF text extraction checks for footer token presence are implemented and passing.
- Deterministic AI output conversion is implemented (sanitized structured HTML insertion).
- PDF checks now include strict per-page footer token mapping.
- PDF checks now include strict per-page header token mapping.
- Preflight audit/triage v1 is documented for fixture corpus.
- Preflight UI now includes severity/confidence labels on issues.
- Preflight UI now includes rule toggles and threshold controls.
- Preflight UI now includes optional auto-fix suggestions per issue type.
- One-click safe fix is implemented for `heading_at_page_end`.
- Markdown/text import is supported and workflow auto-switches to paged A4 preview.
- Dedicated `Czech Typeset` AI action is available for fast formatting pass.
- Oversized single-block pagination now has split fallback to avoid endless single-page output.

## m2 done criteria

See `docs/reports/m2-done-criteria.md`.

## if stop-and-reframe (next 5 actions)

1. Freeze current MVP branch and document limitations.
2. Re-scope project as draft-first assistant only.
3. Remove parity commitments from roadmap.
4. Reduce page engine investment.
5. Replan architecture with stricter scope boundaries.
