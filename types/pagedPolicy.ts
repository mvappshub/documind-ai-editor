export type PageNumberFormat = 'arabic' | 'roman-lower' | 'roman-upper';

export interface PagedLayoutPolicy {
  showHeader: boolean;
  showFooter: boolean;
  showHeaderOnFirstPage: boolean;
  showFooterOnFirstPage: boolean;
  startPageNumber: number;
  pageNumberFormat: PageNumberFormat;
  leftHeaderTemplate: string;
  rightHeaderTemplate: string;
  leftFooterTemplate: string;
  rightFooterTemplate: string;
}

export const DEFAULT_PAGED_LAYOUT_POLICY: PagedLayoutPolicy = {
  showHeader: true,
  showFooter: true,
  showHeaderOnFirstPage: false,
  showFooterOnFirstPage: true,
  startPageNumber: 1,
  pageNumberFormat: 'arabic',
  leftHeaderTemplate: '{title}',
  rightHeaderTemplate: 'A4',
  leftFooterTemplate: 'DocuMind Layout Preview',
  rightFooterTemplate: '{page}',
};

