# m2 done criteria (parity hardening)

## objective

Move from MVP parity baseline to repeatable and trustworthy draft-to-print workflow evidence.

## criteria

1. Parity CI gate is green on all 10 fixtures (`npm run test:parity:ci`).
2. Repeated run stability is demonstrated (`REPEAT_COUNT=3`) with no unstable fixtures.
3. Layout evidence depth exists per fixture (`layoutChecks`, `pageMeta`) in parity artifacts.
4. Manual visual checklist exists and is current for all fixtures in parity report.
5. Preflight tuning changes are documented and verified in build + parity runs.
6. Top 3 known preflight false positives are either fixed or explicitly documented as mitigations.
7. PDF text checks validate footer page-number token presence in exported artifacts.
8. AI-generated output is converted to deterministic structured HTML (no inline styles/scripts).

## evidence files

- `.snapshots/parity/parity-results.json`
- `.snapshots/parity/parity-summary.json`
- `.snapshots/parity/parity-performance-summary.json`
- `.snapshots/parity/parity-stability-summary.json`
- `.snapshots/preflight/preflight-audit.json`
- `docs/reports/mvp-parity-report.md`
- `docs/reports/mvp-sprint-report.md`
- `docs/reports/preflight-triage-v1.md`

## current status

- criteria 1: pass
- criteria 2: pass (full 10-fixture repeat stability gate)
- criteria 3: pass
- criteria 4: pass
- criteria 5: pass
- criteria 6: pending (needs real-user corpus triage)
- criteria 7: pass
- criteria 8: pass
