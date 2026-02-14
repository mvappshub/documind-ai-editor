# mvp gate decision

## decision

`continue`

## date

- 2026-02-14

## evidence used

1. `docs/reports/mvp-sprint-report.md`
2. `docs/reports/mvp-parity-report.md`
3. parity artifacts in `.snapshots/parity/`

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

## if continue (next 5 actions)

1. Add CI parity gate (`test:parity:ci`) to prevent regressions.
2. Add manual visual checklist per fixture (header/footer alignment, page-number consistency).
3. Tune preflight precision to reduce false positives.
4. Expand golden fixture corpus from 5 to 10 documents.
5. Start focused UX polish on paged controls and export workflow.

Progress note:

- CI parity gate is now implemented and passing on current fixture set.

## if stop-and-reframe (next 5 actions)

1. Freeze current MVP branch and document limitations.
2. Re-scope project as draft-first assistant only.
3. Remove parity commitments from roadmap.
4. Reduce page engine investment.
5. Replan architecture with stricter scope boundaries.
