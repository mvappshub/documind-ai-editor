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

- preview vs pdf visual parity: artifacts generated, manual visual checklist completed
- page break parity: acceptable for MVP baseline after Day 4 fix
- major mismatches count: 0 critical page-count mismatches in fixture thresholds (10/10 pass)
- layout shell checks: 10/10 fixtures passed automated header/footer shell + sequential page-number checks
- PDF text checks: 10/10 fixtures passed header/footer token presence, strict per-page mapping, and PDF page-count checks

## findings

1. Automated capture pipeline is functional and repeatable.
2. Pagination inflation root-cause was measurement container configuration in `PagedA4Preview`.
3. After fix, all fixture page-count results are in expected ranges.
4. Capture mode now hides top app chrome and sidebar, producing clean layout-only artifacts.
5. Corpus now covers 10 fixture documents including structured, list-heavy, table-heavy, and longer flow text.
6. Added layout evidence depth in parity JSON (`layoutChecks`, `pageMeta`) for each fixture.
7. Added PDF text extraction checks (`pdfTextChecks`) to verify header/footer tokens in exported PDFs.

## manual visual checklist (2026-02-14)

| fixture | page shell | header/footer render | page number continuity | status | evidence |
|---|---|---|---|---|---|
| doc-01-short-article | pass | pass | pass | pass | `.snapshots/parity/doc-01-short-article.png` + `.pdf` |
| doc-02-long-article | pass | pass | pass | pass | `.snapshots/parity/doc-02-long-article.png` + `.pdf` |
| doc-03-heading-dense | pass | pass | pass | pass | `.snapshots/parity/doc-03-heading-dense.png` + `.pdf` |
| doc-04-lists | pass | pass | pass | pass | `.snapshots/parity/doc-04-lists.png` + `.pdf` |
| doc-05-table-near-break | pass | pass | pass | pass | `.snapshots/parity/doc-05-table-near-break.png` + `.pdf` |
| doc-06-structured-guide | pass | pass | pass | pass | `.snapshots/parity/doc-06-structured-guide.png` + `.pdf` |
| doc-07-checklist-heavy | pass | pass | pass | pass | `.snapshots/parity/doc-07-checklist-heavy.png` + `.pdf` |
| doc-08-academic-tone | pass | pass | pass | pass | `.snapshots/parity/doc-08-academic-tone.png` + `.pdf` |
| doc-09-table-report | pass | pass | pass | pass | `.snapshots/parity/doc-09-table-report.png` + `.pdf` |
| doc-10-long-flow | pass | pass | pass | pass | `.snapshots/parity/doc-10-long-flow.png` + `.pdf` |

## performance sanity (long fixture)

- command: `npm run test:parity:perf`
- fixture scope: `doc-10-long-flow`
- repeats: 3
- run durations: 2163 ms, 1858 ms, 2322 ms
- average: 2114.33 ms
- unstable fixtures across repeats: none
- evidence: `.snapshots/parity/parity-performance-summary.json`

## stability gate (full corpus)

- command: `npm run test:parity:stability`
- repeats: 3 over all 10 fixtures
- run durations: 18440 ms, 18034 ms, 20748 ms
- average: 19074 ms
- unstable fixtures across repeats: none
- evidence: `.snapshots/parity/parity-stability-summary.json`

## recommended fixes

1. Continue M2 hardening for preflight precision on real user documents.
2. Add stronger PDF token matching for repeated headers that share body vocabulary.
3. Keep `test:parity:stability` as release candidate gate.
