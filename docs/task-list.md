# task list (live execution checklist)

## 1) core editor & layout
- [x] psaní přímo v A4 stránkách (bez preview přepínače)
- [x] import markdown/txt/docx do stejného psacího režimu
- [x] rozdělení dlouhého obsahu na samostatné A4 stránky
- [x] pravý AI panel fixně docknutý přes celou pravou stranu
- [x] odstranění zbytečných UI výplní (welcome text, dekorativní chat prvky)
- [x] zúžení hlavní horní lišty
- [ ] dolaďit responsivní chování panelu na menších noteboocích (1366x768)
- [ ] přidat volitelný split-resize pravého panelu (drag šířka)

## 2) AI workflow (safety-first)
- [x] chat-based asistent místo modalu
- [x] undo posledních AI revizí
- [x] guard proti destruktivnímu zkrácení textu
- [x] apply/reject workflow pro AI návrh (návrh se neaplikuje automaticky)
- [x] režim generate-from-scratch vs edit-existing
- [x] scoped patching (cílené zásahy místo full rewrite v edit režimu)
- [ ] víceúrovňové AI undo/redo s viditelnou historií revizí
- [ ] vizuální diff náhledu změn (co přesně se změní)
- [ ] per-block apply/reject (ne jen celý návrh)
- [ ] automatická detekce intentu s vyšší přesností (klasifikátor místo regex)

## 3) typografická kvalita (rule engine)
- [x] základní heading hygiene (1x h1, omezení skoků v úrovních)
- [x] základní dělení extrémně dlouhých odstavců
- [x] základní oprava slepených slov
- [x] gate na zjevně nekvalitní výstup (strukturální/čitelnostní fail)
- [ ] tvrdá pravidla widow/orphan na úrovni automatických oprav (ne jen detekce)
- [ ] pravidla keep-with-next pro nadpis + první odstavec při AI úpravách
- [ ] normalizace seznamů/tabulek deterministicky bez závislosti na AI
- [ ] české typografické mikropravidla (mezery, pomlčky, uvozovky) jako auto-fix pass
- [ ] scoring kvality sazby (0-100) + důvody failu

## 4) preflight & print parity
- [x] preflight panel a základní issue typy (widow/orphan/heading-end)
- [x] parity CI capture běh
- [x] tisk bez UI overlay vrstev
- [ ] přesnější mapování preflight issue -> konkrétní blok v dokumentu (jump-to)
- [ ] stabilnější shoda preview vs print na dlouhých smíšených dokumentech
- [ ] PDF export režim s deterministickým výstupem a kontrolním checksumem

## 5) UX polish (minimal, practical)
- [x] odstranění zbytečných labelů v patičce stránky
- [x] zrušení výchozího ukázkového textu v dokumentu
- [x] klávesové zkratky pro apply/reject návrhu
- [ ] přehledný stavový řádek: draft / návrh připraven / aplikováno
- [ ] explicitní indikátor “AI mění jen relevantní část” u edit režimu

## 6) testy a hardening
- [x] build + unit + parity běhy na každém hlavním balíku změn
- [x] unit testy pro scoped patching (pozitivní i negativní scénáře)
- [x] unit testy pro typeset rule engine (heading, long paragraphs, glued words)
- [ ] golden testy pro české typografické edge-cases
- [ ] regresní e2e test: chat prompt -> návrh -> apply -> print parity

## 7) release criteria (must-have)
- [ ] AI nesmí bez explicitního pokynu mazat významnou část dokumentu (prokazatelně testem)
- [ ] výstup při generování od nuly musí projít typografickým gate bez ručních oprav
- [ ] preview a print/PDF musí být prakticky shodné pro golden docs
- [ ] workflow “import -> AI úprava -> apply -> print” musí být stabilní bez blockerů

---

## execution rule
- postup: vždy brát další `unchecked` položku s nejvyšším dopadem.
- po dokončení: zaškrtnout, ověřit (`build + unit + parity`), commitnout.
