# mvp sprint report

## summary

- sprint window: day 1-5 completed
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

## not delivered

1. CI automation for parity pass/fail gate.

## key blockers

1. No blocking issue for current Day 5 scope.

## technical notes

- Build verification passed (`npm run build`).
- Runtime parity capture passed via `npm run test:parity`.
- CI parity gate passed via `npm run test:parity:ci`.
- Day 2 header/footer/page-number policy has been implemented.
- Day 3 parity capture completed; results stored in `.snapshots/parity/parity-results.json`.
- Day 4 parity rerun after fix: all fixtures are in expected page-count ranges.
- Day 5 visual pass completed with clean artifacts (no top UI contamination).

## next actions (max 5)

1. Start Day 6 UX polish on `edit -> paged -> print/pdf` flow.
2. Expand fixture corpus from 5 to 10 docs.
3. Prepare final end-of-sprint gate wrap-up.
