# golden docs (mvp set)

This folder documents the 10 fixtures used for MVP parity and workflow validation.
Runtime fixture files currently live in `public/golden-docs/` so they can be loaded by URL query params.

## required files

1. `doc-01-short-article.md`
2. `doc-02-long-article.md`
3. `doc-03-heading-dense.md`
4. `doc-04-lists.md`
5. `doc-05-table-near-break.md`
6. `doc-06-structured-guide.md`
7. `doc-07-checklist-heavy.md`
8. `doc-08-academic-tone.md`
9. `doc-09-table-report.md`
10. `doc-10-long-flow.md`

## validation goals

1. page breaks remain stable between preview and PDF.
2. header/footer/page numbering render correctly.
3. preflight warnings are relevant and not excessively noisy.

## usage

- Load each file into the editor.
- Or open with query params: `/?fixture=doc-01-short-article&mode=paged`
- Switch to paged preview.
- Export to PDF.
- Compare with preview using `docs/reports/mvp-parity-report.md`.

## automation

- Local capture: `npm run test:parity`
- CI-style gate (fail on review-needed): `npm run test:parity:ci`
- Long-text repeat sanity: `npm run test:parity:perf`
- Full-corpus stability gate (3 repeats): `npm run test:parity:stability`
