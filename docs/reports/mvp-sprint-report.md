# mvp sprint report

## summary

- sprint window: day 1-7 completed
- owner: codex + marti
- overall status: `on-track`

## delivered

1. Shared A4 layout constants introduced (`constants/layout.ts`).
2. Edit mode geometry moved from hardcoded values to shared constants (`components/Editor.tsx`).
3. Paged preview pagination now consumes shared content dimensions (`components/PagedA4Preview.tsx`).
4. CSS scoping fixed so edit-only `.ql-editor` rules no longer leak into paged preview (`index.html`, `index.css`).
5. Print selectors split for edit vs paged preview to reduce layout drift in export.
6. Added explicit page policy model for paged preview (`types/pagedPolicy.ts`).
7. Added runtime controls in UI for header/footer policy, first page behavior, page number format, and start index.
8. Paged preview now renders header/footer via templates and policy rules.
9. Implemented URL fixture loading (`?fixture=<name>&mode=paged`) with markdown ingestion from `public/golden-docs`.
10. Added automated parity capture script (`scripts/parity-capture.mjs`) with screenshot + PDF + JSON metadata output.
11. Created MVP fixture corpus in `public/golden-docs` and executed first parity run.
12. Fixed pagination inflation in measurement logic (`components/PagedA4Preview.tsx`).
13. Added expected page-count ranges + automatic pass/review status in parity capture output.
14. Added capture mode to hide app chrome/sidebar during parity capture.
15. Re-ran parity capture with clean layout-only screenshots.
16. Added CI parity gate script (`test:parity:ci`) with fail-on-review behavior.
17. Stabilized parity capture timing by waiting for first `.a4-sheet` render.
18. Added Day 6 paged workflow polish in a single `Layout settings` panel.
19. Added paged policy presets (`Book`, `Article`, `Academic`) with one-click reset to defaults.
20. Added hide/show toggle for advanced paged settings to reduce UI clutter.
21. Added Day 7 gate acceptance checklist artifact (`docs/reports/mvp-gate-checklist.md`).
22. Expanded fixture corpus from 5 to 10 docs and validated it in parity CI.
23. Added parity evidence-depth capture (`layoutChecks`, `pageMeta`) in parity automation output.
24. Completed manual visual checklist for all 10 fixtures in parity report.
25. Added long-text repeated performance sanity run and evidence artifact.
26. Tuned preflight signal quality (ignore short blocks + per-page/type issue caps).
27. Added page-break hardening in paged preview (`keep-with-next`, `keep-together`) for headings, captions, tables, lists, and block quotes.
28. Added full-corpus stability gate (`test:parity:stability`) and verified no unstable fixtures across 3 runs.
29. Added PDF text extraction checks for page-number footer tokens in parity automation.
30. Implemented deterministic AI layout pipeline with sanitization and structured section conversion (`utils/aiLayout.ts`), covered by unit tests.
31. Upgraded PDF checks to strict per-page footer token mapping in parity gate.
32. Added preflight triage report from automated fixture audit (`docs/reports/preflight-triage-v1.md`).
33. Extended strict per-page PDF checks to page header tokens.
34. Added preflight severity/confidence labels in UI issue cards.
35. Added preflight rule toggles and threshold controls (min lines, heading buffer) in UI.
36. Added optional auto-fix suggestions per preflight issue type in UI.
37. Added one-click safe fix action for `heading_at_page_end` issues.
38. Added markdown/text import support (`.md`, `.markdown`, `.txt`) for long source texts.
39. Auto-switch to paged A4 preview after import and AI formatting to avoid endless-page view.
40. Added dedicated AI action `Czech Typeset` for Czech typesetting-style restructuring.
41. Fixed oversized-block pagination fallback to prevent single endless A4 page in paged mode.

## not delivered

1. None for M1/M2 handoff scope.

## key blockers

1. No blocking issue for current handoff.

## technical notes

- Build verification passed (`npm run build`).
- Runtime parity capture passed via `npm run test:parity`.
- CI parity gate passed via `npm run test:parity:ci`.
- Day 6 UX polish completed in `App.tsx` for `edit -> paged -> print/pdf` flow.
- Day 2 header/footer/page-number policy has been implemented.
- Day 3 parity capture completed; results stored in `.snapshots/parity/parity-results.json`.
- Day 4 parity rerun after fix: all fixtures are in expected page-count ranges.
- Day 5 visual pass completed with clean artifacts (no top UI contamination).
- M2 hardening baseline started: parity evidence depth + preflight noise tuning.

## next actions (max 5)

1. Start backlog triage for top 3 preflight false-positive cases from real user docs.
2. Add optional one-click safe fixes for orphan/widow cases.
3. Keep collecting real long markdown docs for regression.
