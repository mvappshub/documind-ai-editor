# Professional Typesetting Tool Roadmap (A4, Print-Ready)

## 1. Product North Star

Build a professional editorial/typesetting tool where:

- Layout in editor matches print/PDF page breaks as closely as possible.
- A4 page model is deterministic and rule-driven (not best-effort CSS only).
- Typography rules are enforceable and measurable (widows/orphans, keep-with-next, etc.).
- AI works as a constrained production assistant, not a free-form text generator.

Success criteria:

- >= 95% page-break parity between preview and exported PDF on golden documents.
- 0 blocking preflight issues on documents marked as publish-ready.
- Stable pagination behavior across supported environments.

---

## 2. Hard Architectural Decision

Current stack (`ReactQuill` + continuous flow DOM) is suitable for drafting, but not sufficient for production-grade pagination.

Target architecture:

1. **Document Model Layer**
   - Structured schema for blocks/inline marks/metadata.
   - Explicit style roles (Body, Heading1..3, Quote, Caption, Table body, etc.).

2. **Pagination/Layout Engine**
   - A4 metrics as source of truth.
   - Incremental reflow.
   - Rule engine for page-breaking constraints.

3. **Rendering Layer**
   - Edit mode and page-preview mode over same model.
   - Locked layout mode before export.

4. **Export Pipeline**
   - Deterministic PDF output (embedded fonts, fixed metrics).
   - Preflight checks and pass/fail gates.

---

## 3. Phased Delivery Plan

## Phase 0 - Technical Feasibility Spike (1-2 weeks)

Goal: prove the critical path is technically achievable.

Tasks:

- Implement a minimal page-aware prototype over a structured model.
- Validate deterministic line measurement for Czech + Latin text.
- Validate page-break reproducibility (same input => same breaks).
- Compare preview vs generated PDF on 3 representative test docs.

Exit criteria:

- Clear go/no-go decision with evidence.
- Initial performance baseline and known bottlenecks.

Deliverables:

- `docs/spike-report.md`
- `docs/known-risks.md`
- Prototype branch with benchmark scripts.

---

## Phase 1 - Document Schema v1 (2-3 weeks)

Goal: move from raw HTML handling to strict structured document model.

Tasks:

- Define schema for block/inline elements.
- Add normalization pipeline from import/AI output into schema.
- Add migration from existing content to new model.
- Introduce style system (named paragraph/character styles).

Exit criteria:

- Any user content is normalized into valid schema.
- Invalid AI/user HTML cannot enter final layout path unvalidated.

Deliverables:

- `docs/schema-v1.md`
- `docs/style-system-v1.md`

---

## Phase 2 - Pagination Engine v1 (4-6 weeks)

Goal: deterministic A4 pagination in app.

Tasks:

- Implement page builder with A4 geometry (page box + text area + margins).
- Implement line fitting and block flow.
- Support explicit break controls:
  - `keep-with-next`
  - `keep-lines-together`
  - `page-break-before/after`
- Handle tables/lists/quotes with `avoid-break-inside` semantics.

Exit criteria:

- Stable reflow after edits.
- Reproducible page numbering and break positions on golden docs.

Deliverables:

- `docs/pagination-engine-v1.md`
- Layout snapshots test baseline.

---

## Phase 3 - Professional Typesetting Rules (2-4 weeks)

Goal: implement core typographic and editorial constraints.

Tasks:

- Widow/orphan control.
- Heading break rules (no isolated heading at page bottom).
- Keep caption with figure/table.
- Language-aware spacing and punctuation normalization (CZ specifics).
- Optional hyphenation strategy integration.

Exit criteria:

- Preflight detects + suggests fixes for all core rule violations.
- Auto-fix pipeline for safe transformations.

Deliverables:

- `docs/typesetting-rules-v1.md`
- `docs/preflight-spec-v1.md`

---

## Phase 4 - Header/Footer/Sections Engine (2-3 weeks)

Goal: true publishing layout controls.

Tasks:

- Running headers (book title/chapter title).
- Page number formats and section restarts.
- Different first page / odd-even page behaviors.
- Header/footer template editor.

Exit criteria:

- Multi-section documents support independent numbering and templates.

Deliverables:

- `docs/sections-header-footer-v1.md`

---

## Phase 5 - AI Typesetter Agent (3-5 weeks)

Goal: AI is constrained by production layout rules.

Tasks:

- Replace free-form prompt insertion with schema-constrained outputs.
- Add operation-level AI actions:
  - `split_paragraph`
  - `merge_paragraph`
  - `promote_heading`
  - `insert_transition`
  - `rebalance_page_breaks`
- Add explanation metadata for every AI change.
- Add approval workflow: preview diff -> accept/reject.

Exit criteria:

- AI never injects arbitrary HTML into final model.
- AI changes are traceable, reversible, and rule-compliant.

Deliverables:

- `docs/ai-agent-spec-v1.md`
- `docs/ai-safety-constraints.md`

---

## Phase 6 - Export Reliability and QA Hardening (2-4 weeks)

Goal: production reliability.

Tasks:

- Deterministic PDF export with embedded fonts.
- Visual diff automation: preview vs export.
- Golden documents regression suite.
- Performance targets for long docs (100+ pages).
- Crash recovery and autosave integrity.

Exit criteria:

- CI blocks release on layout regressions.
- Publish-ready checklist passes on test corpus.

Deliverables:

- `docs/export-and-qa-v1.md`
- CI preflight + visual regression pipeline.

---

## 4. Required Test Corpus (Golden Documents)

Create at least 20 canonical test documents:

- Short/medium/long prose.
- Dense headings.
- Lists inside lists.
- Tables near page boundaries.
- Quotes and captions.
- Mixed formatting and inline emphasis.
- Czech typography edge cases.

All major releases must run against this corpus.

---

## 5. Risks and Mitigations

1. **Risk:** Browser rendering drift.
   - Mitigation: freeze rendering environment in export path and test snapshots.

2. **Risk:** AI structural corruption.
   - Mitigation: schema validation + operation whitelist + diff approval.

3. **Risk:** Pagination performance on large docs.
   - Mitigation: incremental layout + cache measured fragments.

4. **Risk:** Scope explosion.
   - Mitigation: strict phase gates with measurable exit criteria.

---

## 6. Near-Term Execution (Next 10 Working Days)

1. Finalize schema-v1 draft.
2. Build phase-0 spike branch for deterministic pagination.
3. Add 6 initial golden documents.
4. Implement first visual parity check (preview vs PDF).
5. Decide go/no-go for full migration from current editing core.

---

## 7. Decision Framework

Continue only if Phase 0 confirms:

- Deterministic page breaks are technically feasible.
- Export parity is measurable and improvable.
- Performance can meet editing expectations.

If not confirmed, reposition product as drafting assistant (not professional typesetting tool).

