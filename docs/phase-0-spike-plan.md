# phase 0 mvp sprint plan (7 days)

## účel

Nezaseknout se v overengineeringu a zároveň ověřit, že produkt má reálný užitek.

Tento sprint má dodat použitelné MVP pro A4 sazbu a tisk:

- samostatné A4 stránky,
- funkční záhlaví/zápatí/číslování,
- shoda preview vs PDF v praxi.

## mvp scope (hard limit)

## in-scope

1. `paged a4 preview` jako výchozí publish režim.
2. `header/footer/page numbers` na každé stránce.
3. `pdf export parity` na 5 golden dokumentech.
4. `preflight v1`:
   - widow/orphan
   - heading at page end

## out-of-scope

1. nový editor engine.
2. schema migration.
3. pokročilé ai operace.
4. multi-section režim.

## denní plán

1. den 1
   - finalizace page geometry (A4 + margins + content box)
   - fix vizuální konzistence mezi edit a paged preview

2. den 2
   - stabilizace header/footer rendering
   - page numbers policy (first page, format)

3. den 3
   - export pipeline (PDF)
   - základní parity check (preview screenshot vs PDF raster)

4. den 4
   - preflight v1 heuristiky
   - zobrazení issue listu po stránkách

5. den 5
   - 5 golden dokumentů
   - bugfix pass podle výsledků

6. den 6
   - UX polish pro workflow `edit -> paged -> print/pdf`
   - performance sanity check na delším textu

7. den 7
   - rozhodovací gate
   - report + doporučení dalšího kroku

## golden dokumenty (mvp sada)

1. krátký článek (2 strany)
2. delší článek (10+ stran)
3. text s častými nadpisy
4. text se seznamy
5. text s tabulkou u konce stránky

## gate criteria (day 7)

## continue

Pokračujeme do další fáze pouze pokud:

1. preview/PDF vizuální shoda je na většině golden dokumentů akceptovatelná.
2. page numbering + header/footer funguje konzistentně.
3. preflight nachází relevantní problémy bez extrémního šumu.
4. workflow je použitelný bez „ručního boje“.

## stop-and-reframe

Zastavíme a změníme přístup pokud:

1. preview/PDF se výrazně rozchází.
2. paged preview je nestabilní při běžné editaci.
3. preflight generuje převážně false positives.

## sprint artefakty

- `docs/reports/mvp-sprint-report.md`
- `docs/reports/mvp-parity-report.md`
- `docs/reports/mvp-gate-decision.md`

## okamžitě po schválení plánu

1. založit branch `mvp/paged-a4-parity`
2. vytvořit 5 golden dokumentů
3. začít dnem 1 dle tohoto plánu
