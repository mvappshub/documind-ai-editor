# schema v1

## cíl

Definovat přísný dokumentový model pro sazbu A4, který:

- je stabilní pro paginaci,
- je validovatelný,
- je bezpečný pro AI zásahy,
- není závislý na volném HTML.

## základní entity

## document

- `id: string`
- `title: string`
- `language: "cs" | "en" | ...`
- `page_setup: PageSetup`
- `sections: Section[]`
- `metadata: DocumentMetadata`

## page_setup

- `format: "a4"`
- `orientation: "portrait" | "landscape"`
- `margins_mm: { top: number; right: number; bottom: number; left: number }`
- `header_mm: number`
- `footer_mm: number`
- `mirror_margins: boolean`

## section

- `id: string`
- `name: string`
- `start_type: "continuous" | "next_page" | "odd_page" | "even_page"`
- `header_footer_profile_id: string`
- `page_numbering: PageNumbering`
- `blocks: Block[]`

## page_numbering

- `enabled: boolean`
- `start_at: number`
- `format: "1,2,3" | "i,ii,iii" | "I,II,III"`
- `show_on_first_page: boolean`

## block union

`Block` je union:

- `HeadingBlock`
- `ParagraphBlock`
- `ListBlock`
- `QuoteBlock`
- `TableBlock`
- `ImageBlock`
- `HorizontalRuleBlock`
- `PageBreakBlock`

Každý block sdílí:

- `id: string`
- `type: string`
- `style_id: string`
- `rules: BlockRules`

## block rules

- `keep_with_next: boolean`
- `keep_lines_together: boolean`
- `avoid_page_break_inside: boolean`
- `widows: number` (default 2)
- `orphans: number` (default 2)

## heading block

- `level: 1 | 2 | 3 | 4 | 5 | 6`
- `inlines: Inline[]`

## paragraph block

- `inlines: Inline[]`

## list block

- `ordered: boolean`
- `items: ListItem[]` (`ListItem` obsahuje `Block[]`)

## quote block

- `blocks: Block[]`

## table block

- `caption?: Inline[]`
- `columns: TableColumn[]`
- `rows: TableRow[]`
- `header_rows: number`

## image block

- `asset_id: string`
- `caption?: Inline[]`
- `fit: "contain" | "cover" | "original"`
- `width_mm?: number`
- `height_mm?: number`

## page break block

- `reason: "manual" | "section_start" | "layout_lock"`

## inline union

`Inline` je union:

- `TextRun`
- `SoftBreak`
- `HardBreak`
- `InlineCode`
- `Link`

Každý inline má:

- `marks: Mark[]`

## text run

- `text: string`
- `marks: Mark[]`

## mark union

- `bold`
- `italic`
- `underline`
- `small_caps`
- `superscript`
- `subscript`
- `lang` (pro jazykové přepínání)

## styles

## style catalog

`style_id` odkazuje do katalogu:

- `body`
- `heading-1`
- `heading-2`
- `heading-3`
- `quote`
- `caption`
- `table-cell`

Každý styl obsahuje:

- font family/size/weight
- line-height
- spacing before/after
- indenty
- alignment
- letter/word spacing
- hyphenation policy

## validace

## strukturální pravidla

- `heading-1` nesmí být zanořený v list item bez explicitní výjimky.
- `table` musí mít konzistentní počet buněk v řádku.
- `page_break` nesmí být první block sekce.

## sazební pravidla

- `keep_with_next` u heading stylů default `true`.
- `widows/orphans` minimálně `2`.
- `caption` musí být svázaný s tabulkou/obrázkem.

## ai kontrakt

AI nesmí vracet volné HTML.

AI vrací pouze:

- operace nad schématem (`insert_block`, `update_block`, `split_paragraph`, ...)
- nebo validní JSON reprezentaci `Block[]` proti schema v1.

Každá AI operace musí obsahovat:

- `reason`
- `expected_layout_effect`
- `risk_level`

## import/export mapování

## import docx/html -> schema

- parser -> normalizer -> validator -> fixer -> schema.

## export schema -> pdf/print

- schema -> layout model -> page boxes -> renderer.

## další krok

Vytvořit:

- `docs/style-system-v1.md`
- `docs/operation-contract-v1.md`
- validační testy nad schema fixtures.

