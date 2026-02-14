# implementation plan v1 (mvp-first)

## princip

Nejdřív dodáme použitelné MVP, potom teprve škálujeme do plného profesionálního nástroje.

Strategie:

1. krátký doručitelný sprint,
2. tvrdá decision gate,
3. pokračování jen při prokazatelném přínosu.

## co je cílem mvp

1. stránkový A4 režim, který uživatel chápe jako samostatné listy.
2. funkční záhlaví, zápatí, číslování stránek.
3. tisk/PDF výstup vizuálně blízko preview.
4. základní preflight varování pro nejdůležitější sazební chyby.

## co mvp není

1. plný schema engine.
2. plně deterministický enterprise renderer.
3. kompletní AI sazební orchestrátor.
4. plná podpora všech edge-case dokumentů.

---

## milestone m1 - mvp sprint (7 dní)

Reference: `docs/phase-0-spike-plan.md`

Výstupy:

1. paged a4 preview ve workflow.
2. header/footer/page numbering stabilní v preview + print.
3. PDF export parity report nad 5 golden docs.
4. preflight v1 (widow/orphan + heading-at-page-end).

Definition of done:

1. reporty existují v `docs/reports/`.
2. gate decision je explicitně zaznamenaná.
3. tým umí ukázat 5 dokumentů end-to-end.

---

## milestone m2 - post-gate branch (5-10 dní)

Spustí se pouze při `continue` rozhodnutí.

Výstupy:

1. odstranění největších problémů z m1 reportu.
2. zpevnění parity workflow (repeatable test run).
3. první verze dokumentačního indexu + decisions log.

Definition of done:

1. top 3 problémy z m1 jsou vyřešené nebo zdokumentovaně mitigované.
2. parity test lze spustit opakovaně bez ručních zásahů.

---

## milestone m3 - architecture upgrade plan (po m2)

Teprve tady se rozhoduje o těžších investicích:

1. schema-first migration,
2. nový page-aware engine,
3. rozšířený AI operation model.

Definition of done:

1. existuje ADR s odhadem nákladů a přínosu.
2. je jasné, že upgrade řeší reálné problémy z m1/m2.

---

## decision gates

## gate g1 (po m1)

Otázka: „Je MVP užitečné pro reálné draft -> print použití?“

Pokračovat, když:

1. uživatel zvládne workflow bez blokujících bugů,
2. parity na golden docs je prakticky použitelná,
3. přínos je vyšší než náklady další iterace.

Zastavit/přerámovat, když:

1. preview a PDF jsou příliš odlišné,
2. stránkový režim je nestabilní,
3. opravy by vyžadovaly okamžitý kompletní rewrite.

## gate g2 (po m2)

Otázka: „Má smysl investovat do full professional architecture?“

Rozhodnutí musí být podložené daty z reportů, ne dojmem.

---

## provozní pravidla pro tým

1. žádná nová feature bez vazby na konkrétní gate cíl.
2. každý týden max 1 hlavní technický risk.
3. „done“ znamená:
   - funguje,
   - je otestováno,
   - je zapsané v reportu.

---

## immediate next actions

1. jet podle `docs/phase-0-spike-plan.md`.
2. založit report šablony:
   - `docs/reports/mvp-sprint-report.md`
   - `docs/reports/mvp-parity-report.md`
   - `docs/reports/mvp-gate-decision.md`
3. připravit 5 golden dokumentů do `tests/golden-docs/`.

