# Single-User Quality + Diagramy Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Zvednout spolehlivost osobního editoru pro kvalitní sazbu/psaní (bez kolaborace), opravit klíčové mezery a přidat praktickou podporu diagramů z Markdownu.

**Architecture:** Zůstat v aktuální React/Vite architektuře, ale doplnit 3 vrstvy: (1) stabilní UX kvality (preflight UI + autosave/recovery), (2) konzistentní konfiguraci AI/runtime, (3) diagram pipeline pro MD (`code fence -> interní model -> render v preview/print`). Každá změna půjde přes test-first postup a malé commity.

**Tech Stack:** React 18, TypeScript, Vite, Playwright, Node test runner, `jsdom`, nově `mermaid` (pro render diagramů).

---

## Scope a rozhodnutí (po porovnání s `docs/upgrade-plan.md`)

- **Zahrnout teď (P0/P1):**
  - preflight UI aktivace + ověřitelný workflow status
  - autosave + crash recovery
  - config/env konsolidace AI klíče
  - diagramy v Markdown (`mermaid`) a jejich tisknutelný výstup
  - oprava E2E gate, aby odpovídala skutečnému UI
- **Odložit (P2+):**
  - plný styles system, templates knihovna, advanced media editing
- **Vynechat záměrně:**
  - týmová kolaborace, komentáře, realtime editing, cloud integrace

## Prioritizace

- **P0 (must-have):** Task 1, 2, 3, 6
- **P1 (core value):** Task 4, 5
- **P2 (stabilizace):** Task 7

---

### Task 1: Re-aktivace preflight UI + viditelný stav workflow

**Files:**
- Modify: `App.tsx`
- Modify: `components/AIAssistant.tsx`
- Test: `tests/preflight-ui-state.test.ts` (new)

**Step 1: Write the failing test**

```ts
import test from 'node:test';
import assert from 'node:assert/strict';

test('shows preflight issue panel when issues exist', async () => {
  // render App with fixture that triggers preflight issue
  // assert panel heading + at least one issue card is visible
  assert.ok(false);
});

test('shows explicit workflow badge draft/proposal/applied', async () => {
  // trigger proposal and apply flow
  // assert visible badge text changes in UI
  assert.ok(false);
});
```

**Step 2: Run test to verify it fails**

Run: `npm run test:unit`
Expected: FAIL in `tests/preflight-ui-state.test.ts` (missing UI elements)

**Step 3: Write minimal implementation**

- V `App.tsx`:
  - změnit `showPreflight` na ovladatelný stav (default `true` mimo capture mode)
  - vykreslit preflight panel místo `null`
  - použít existující data `preflightIssues`, `suggestionForIssueType`, `handleApplyHeadingFix`, `jumpToIssueBlock`
  - přidat viditelný `workflowStatus` badge do headeru
- V `components/AIAssistant.tsx`:
  - nechat apply/reject ovládání, jen sjednotit texty se stavovým badgem

**Step 4: Run test to verify it passes**

Run: `npm run test:unit`
Expected: PASS pro nové testy + žádná regrese stávajících testů

**Step 5: Commit**

```bash
git add App.tsx components/AIAssistant.tsx tests/preflight-ui-state.test.ts
git commit -m "fix: restore preflight ui and visible workflow status"
```

---

### Task 2: Skutečný autosave + recovery draftu

**Files:**
- Modify: `App.tsx`
- Create: `utils/draftStorage.ts`
- Test: `tests/draft-storage.test.ts` (new)

**Step 1: Write the failing test**

```ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { saveDraft, loadDraft, clearDraft } from '../utils/draftStorage';

test('persists and restores draft content + fileName', () => {
  saveDraft({ fileName: 'Test', content: '<p>Ahoj</p>' });
  const draft = loadDraft();
  assert.equal(draft?.fileName, 'Test');
  assert.equal(draft?.content, '<p>Ahoj</p>');
  clearDraft();
});
```

**Step 2: Run test to verify it fails**

Run: `npm run test:unit`
Expected: FAIL (`draftStorage` missing)

**Step 3: Write minimal implementation**

- `utils/draftStorage.ts`:
  - `saveDraft`, `loadDraft`, `clearDraft` nad `localStorage`
  - přidat timestamp + jednoduchou verzi schématu
- `App.tsx`:
  - debounce autosave při změně `content`/`fileName`
  - při startu načíst draft a nabídnout recovery (inline banner)
  - text „Auto-saved locally“ podmínit skutečným timestampem posledního uložení

**Step 4: Run test to verify it passes**

Run: `npm run test:unit`
Expected: PASS nových testů

**Step 5: Commit**

```bash
git add App.tsx utils/draftStorage.ts tests/draft-storage.test.ts
git commit -m "feat: add local draft autosave and recovery"
```

---

### Task 3: Konsolidace env konfigurace AI (single-user safe baseline)

**Files:**
- Modify: `services/geminiService.ts`
- Modify: `README.md`
- Modify: `.env.local` (example note in docs only)
- Test: `tests/gemini-config.test.ts` (new)

**Step 1: Write the failing test**

```ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveGeminiApiKey } from '../services/geminiService';

test('prefers VITE_GEMINI_API_KEY and reports clear error when missing', () => {
  const key = resolveGeminiApiKey({ VITE_GEMINI_API_KEY: 'abc' } as any);
  assert.equal(key, 'abc');
});
```

**Step 2: Run test to verify it fails**

Run: `npm run test:unit`
Expected: FAIL (helper not exported/implemented)

**Step 3: Write minimal implementation**

- V `services/geminiService.ts`:
  - přidat `resolveGeminiApiKey(importMetaEnv)`
  - používat `import.meta.env.VITE_GEMINI_API_KEY` (fallback pouze pro kompatibilitu a warning)
  - vracet jasnou chybu s návodem
- V `README.md`:
  - sjednotit instrukci na `VITE_GEMINI_API_KEY`

**Step 4: Run test to verify it passes**

Run: `npm run test:unit`
Expected: PASS + žádný rozpad runtime

**Step 5: Commit**

```bash
git add services/geminiService.ts README.md tests/gemini-config.test.ts
git commit -m "fix: align gemini env key handling with vite config"
```

---

### Task 4: Markdown parser rozšířit o code fences + Mermaid bloky

**Files:**
- Modify: `utils/markdownToHtml.ts`
- Create: `utils/markdownDiagrams.ts`
- Test: `tests/markdown-diagrams.test.ts` (new)

**Step 1: Write the failing test**

```ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { markdownToHtml } from '../utils/markdownToHtml';

test('parses mermaid fenced block into diagram placeholder node', () => {
  const md = '```mermaid\ngraph TD\nA-->B\n```';
  const html = markdownToHtml(md);
  assert.match(html, /data-diagram-type="mermaid"/);
  assert.match(html, /graph TD/);
});
```

**Step 2: Run test to verify it fails**

Run: `npm run test:unit`
Expected: FAIL (fenced blocks unsupported)

**Step 3: Write minimal implementation**

- V `utils/markdownToHtml.ts`:
  - přidat parser fenced bloků
  - pro `mermaid` generovat bezpečný placeholder, např.:
    - `<p data-diagram-type="mermaid" data-diagram-source="...">[Diagram: Mermaid]</p>`
- V `utils/markdownDiagrams.ts`:
  - helpery na encode/decode diagram source (bezpečný escaping)

**Step 4: Run test to verify it passes**

Run: `npm run test:unit`
Expected: PASS pro parser diagramů

**Step 5: Commit**

```bash
git add utils/markdownToHtml.ts utils/markdownDiagrams.ts tests/markdown-diagrams.test.ts
git commit -m "feat: add markdown mermaid block parsing"
```

---

### Task 5: Render Mermaid diagramů v A4 preview + print flow

**Files:**
- Modify: `components/PagedA4Preview.tsx`
- Modify: `index.css` (diagram styles for print)
- Modify: `package.json` (dependency `mermaid`)
- Test: `tests/paged-preview-diagrams.test.ts` (new)
- Test/E2E: `scripts/parity-capture.mjs` (diagram fixture)
- Create: `public/golden-docs/doc-13-mermaid-diagrams.md`

**Step 1: Write the failing test**

```ts
import test from 'node:test';
import assert from 'node:assert/strict';

test('renders mermaid placeholder into svg container in paged preview', async () => {
  // mount preview with diagram placeholder html
  // expect .diagram-mermaid svg exists
  assert.ok(false);
});
```

**Step 2: Run test to verify it fails**

Run: `npm run test:unit`
Expected: FAIL (no mermaid renderer)

**Step 3: Write minimal implementation**

- Instalace: `npm i mermaid`
- `PagedA4Preview.tsx`:
  - po paginaci najít diagram placeholdery
  - vyrenderovat Mermaid do SVG (deterministické init config)
  - fallback při chybě: čitelný textový blok s diagram source
- `index.css`:
  - fixní styl/šířky SVG pro stabilní print layout
- Přidat fixture `doc-13-mermaid-diagrams.md`

**Step 4: Run test to verify it passes**

Run:
- `npm run test:unit`
- `npm run test:parity`
Expected:
- unit PASS
- parity bez kritické regrese, nový fixture report dostupný

**Step 5: Commit**

```bash
git add package.json package-lock.json components/PagedA4Preview.tsx index.css tests/paged-preview-diagrams.test.ts public/golden-docs/doc-13-mermaid-diagrams.md scripts/parity-capture.mjs
git commit -m "feat: render mermaid diagrams in paged preview and print"
```

---

### Task 6: Oprava E2E chat-proposal flow na reálné UI signály

**Files:**
- Modify: `scripts/e2e-chat-proposal.mjs`
- Modify: `App.tsx` (přidat test-id pro workflow badge)
- Test: e2e script (existing)

**Step 1: Write the failing check**

- Upravit script tak, aby kontroloval existující prvky (`Aplikovat vybrané`, workflow badge), ne neexistující text.

**Step 2: Run test to verify it fails before fix**

Run: `npm run test:e2e:chat`
Expected: FAIL na chybějícím stabilním selectoru pro stav

**Step 3: Write minimal implementation**

- `App.tsx`:
  - přidat `data-testid="workflow-status"` s hodnotou `draft|proposal|applied`
- `scripts/e2e-chat-proposal.mjs`:
  - čekat na `data-testid` + změnu na `applied`
  - zvýšit robustnost timeout/logging

**Step 4: Run test to verify it passes**

Run: `npm run test:e2e:chat`
Expected: PASS + PDF artifact v `.snapshots/e2e/`

**Step 5: Commit**

```bash
git add App.tsx scripts/e2e-chat-proposal.mjs
git commit -m "test: stabilize e2e chat proposal workflow assertions"
```

---

### Task 7: Dokumentace, upgrade alignment a release checklist pro osobní režim

**Files:**
- Modify: `docs/upgrade-plan.md`
- Modify: `docs/task-list.md`
- Create: `docs/reports/single-user-quality-gate.md`

**Step 1: Write the failing doc checklist**

- Vytvořit checklist, který explicitně failne, pokud není:
  - preflight UI viditelný
  - autosave/recovery funkční
  - mermaid diagram render funkční
  - e2e chat flow zelený

**Step 2: Run doc verification**

Run:
- `npm run test:unit`
- `npm run test:parity:ci`
- `npm run test:e2e:chat`
Expected: všechny green před uzavřením plánu

**Step 3: Write minimal implementation**

- Upravit `docs/upgrade-plan.md`:
  - ponechat kvalitu + sazbu
  - odstranit/odsunout kolaborační body
  - přidat diagramy jako oficiální prioritu
- Zapsat výsledek do `docs/reports/single-user-quality-gate.md`

**Step 4: Run final verification**

Run:
- `npm run test:unit && npm run test:parity:ci && npm run test:e2e:chat`
Expected: PASS

**Step 5: Commit**

```bash
git add docs/upgrade-plan.md docs/task-list.md docs/reports/single-user-quality-gate.md
git commit -m "docs: align upgrade plan with single-user quality and diagram priorities"
```

---

## Definition of Done

- Preflight panel je opět reálně použitelný v UI.
- Autosave/recovery funguje a je testovaný.
- Env konfigurace AI je konzistentní (`VITE_GEMINI_API_KEY`).
- Mermaid diagramy z `.md` se zobrazí v preview a drží se v print flow.
- E2E chat proposal test je stabilní.
- Dokumentace reflektuje single-user směr bez kolaboračních požadavků.

## Risks a mitigace

- Mermaid může rozbít pagination výkon na dlouhých dokumentech.
  - Mitigace: lazy render pouze visible pages + fallback placeholder.
- Diagram SVG může mít variabilní výšku.
  - Mitigace: CSS max-width + explicitní container sizing.
- E2E může být flaky kvůli startu dev serveru.
  - Mitigace: robustnější waitForServer + delší timeouty jen pro CI profil.

## Execution order

1. Task 1
2. Task 2
3. Task 3
4. Task 6
5. Task 4
6. Task 5
7. Task 7
