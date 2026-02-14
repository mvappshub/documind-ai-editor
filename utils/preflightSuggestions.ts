import type { PreflightIssueType } from './preflight';

export const suggestionForIssueType = (type: PreflightIssueType): string => {
  switch (type) {
    case 'orphan':
      return 'Zkrať předchozí odstavec nebo přesuň část textu, aby na konci stránky nezůstal osamocený řádek.';
    case 'widow':
      return 'Uprav délku odstavce tak, aby nová stránka nezačínala jediným řádkem odstavce.';
    case 'heading_at_page_end':
      return 'Přesuň nadpis spolu s následujícím odstavcem na další stránku (keep-with-next).';
    default:
      return 'Zkontroluj zalomení a uprav lokální strukturu textu.';
  }
};

