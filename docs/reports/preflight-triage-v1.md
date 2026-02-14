# preflight triage v1

## scope

- date: 2026-02-14
- source: `.snapshots/preflight/preflight-audit.json`
- corpus: 10 golden fixtures (`doc-01` to `doc-10`)

## summary

- fixtures audited: 10
- fixtures with warnings: 1
- total warnings: 2
- top warning types:
  1. `orphan` (1)
  2. `heading_at_page_end` (1)

## observed candidates

1. `doc-02-long-article` / `orphan` on page 1
   - excerpt: "Po výrobě přichází sklad, distribuce a uvedení knihy na trh..."
   - triage: likely true positive (single trailing line before break)
2. `doc-02-long-article` / `heading_at_page_end` on page 1 (`7. Distribuce`)
   - triage: likely true positive (heading close to bottom break zone)

## false-positive status

- No clear false-positive found in current golden corpus after latest tuning.
- Remaining task is to validate on real imported user docs where edge cases (mixed styles, pasted HTML noise, long tables) are more frequent.

## next mitigation focus

1. Capture top 3 noisy cases from real user documents.
2. Add rule-level toggles in preflight UI (orphan, widow, heading-at-page-end).
3. Add issue confidence labels (`high`, `medium`, `low`) for user prioritization.
