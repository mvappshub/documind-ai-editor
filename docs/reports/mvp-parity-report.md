# mvp parity report

## scope

- baseline commit: working tree (day 3 parity capture)
- test date: 2026-02-14
- renderer/browser: Playwright Chromium (headless)
- pdf export method: `page.pdf({ format: "A4", printBackground: true })`

## corpus

| document | pages | result | notes |
|---|---:|---|---|
| doc-01-short-article | 1 | pass | within expected range (1-2) |
| doc-02-long-article | 2 | pass | within expected range (2-4) |
| doc-03-heading-dense | 1 | pass | within expected range (1-3) |
| doc-04-lists | 1 | pass | within expected range (1-2) |
| doc-05-table-near-break | 1 | pass | within expected range (1-2) |
| doc-06-structured-guide | 1 | pass | within expected range (1-3) |
| doc-07-checklist-heavy | 1 | pass | within expected range (1-3) |
| doc-08-academic-tone | 1 | pass | within expected range (1-3) |
| doc-09-table-report | 1 | pass | within expected range (1-3) |
| doc-10-long-flow | 2 | pass | within expected range (2-5) |

## metrics

- preview vs pdf visual parity: artifacts generated, manual visual diff pending
- page break parity: acceptable for MVP baseline after Day 4 fix
- major mismatches count: 0 critical page-count mismatches in fixture thresholds (10/10 pass)

## findings

1. Automated capture pipeline is functional and repeatable.
2. Pagination inflation root-cause was measurement container configuration in `PagedA4Preview`.
3. After fix, all fixture page-count results are in expected ranges.
4. Capture mode now hides top app chrome and sidebar, producing clean layout-only artifacts.
5. Corpus now covers 10 fixture documents including structured, list-heavy, table-heavy, and longer flow text.

## recommended fixes

1. Add regression alert when `parityStatus !== pass` in CI.
2. Add basic textual extraction from PDF for spot-checking footer page numbers.
3. Continue to gate-decision draft with current MVP evidence.
