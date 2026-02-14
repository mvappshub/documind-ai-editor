export type PreflightIssueType = 'widow' | 'orphan' | 'heading_at_page_end';
export type PreflightSeverity = 'high' | 'medium' | 'low';
export type PreflightConfidence = 'high' | 'medium' | 'low';

export interface PreflightIssue {
  id: string;
  type: PreflightIssueType;
  page: number;
  message: string;
  excerpt: string;
  severity: PreflightSeverity;
  confidence: PreflightConfidence;
}

export interface PreflightOptions {
  pageHeightMm?: number;
  marginTopMm?: number;
  marginBottomMm?: number;
  minLinesPerFragment?: number;
  minLinesAfterHeading?: number;
  minBlockChars?: number;
  maxIssuesPerTypePerPage?: number;
  enableWidow?: boolean;
  enableOrphan?: boolean;
  enableHeadingAtPageEnd?: boolean;
}

const MM_TO_PX = 96 / 25.4;

const defaultOptions: Required<PreflightOptions> = {
  pageHeightMm: 297,
  marginTopMm: 25,
  marginBottomMm: 25,
  minLinesPerFragment: 2,
  minLinesAfterHeading: 2,
  minBlockChars: 60,
  maxIssuesPerTypePerPage: 2,
  enableWidow: true,
  enableOrphan: true,
  enableHeadingAtPageEnd: true,
};

const uniqueLineRects = (rects: DOMRect[]): DOMRect[] => {
  const deduped: DOMRect[] = [];
  for (const rect of rects) {
    if (!rect.width || !rect.height) continue;
    const exists = deduped.some((r) => Math.abs(r.top - rect.top) < 0.5);
    if (!exists) deduped.push(rect);
  }
  return deduped.sort((a, b) => a.top - b.top);
};

const excerptFrom = (el: Element): string => {
  const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
  return text.length > 120 ? `${text.slice(0, 117)}...` : text;
};

export const analyzePreflight = (
  editorEl: HTMLElement,
  options: PreflightOptions = {}
): PreflightIssue[] => {
  const cfg = { ...defaultOptions, ...options };
  const issues: PreflightIssue[] = [];
  const issueCounters = new Map<string, number>();

  const style = window.getComputedStyle(editorEl);
  const paddingTopPx = parseFloat(style.paddingTop || '0') || 0;
  const lineHeightPx =
    parseFloat(style.lineHeight || '0') ||
    (parseFloat(style.fontSize || '16') || 16) * 1.6;

  const pageContentHeightPx =
    (cfg.pageHeightMm - cfg.marginTopMm - cfg.marginBottomMm) * MM_TO_PX;

  const editorRect = editorEl.getBoundingClientRect();

  const pageIndexForY = (yFromContentTop: number) =>
    Math.max(1, Math.floor(Math.max(0, yFromContentTop) / pageContentHeightPx) + 1);

  const blockSelector = 'p, li';
  const blocks = Array.from(editorEl.querySelectorAll(blockSelector));

  const canPushIssue = (type: PreflightIssueType, page: number): boolean => {
    const key = `${type}-${page}`;
    const used = issueCounters.get(key) || 0;
    if (used >= cfg.maxIssuesPerTypePerPage) return false;
    issueCounters.set(key, used + 1);
    return true;
  };

  for (const block of blocks) {
    const blockExcerpt = excerptFrom(block);
    if (blockExcerpt.length < cfg.minBlockChars) continue;

    const range = document.createRange();
    range.selectNodeContents(block);
    const rects = uniqueLineRects(Array.from(range.getClientRects()));
    if (rects.length <= cfg.minLinesPerFragment) continue;

    const linePages = rects.map((rect) => {
      const yContent = rect.top - editorRect.top - paddingTopPx;
      return pageIndexForY(yContent);
    });

    const pageLineCounts = new Map<number, number>();
    for (const page of linePages) {
      pageLineCounts.set(page, (pageLineCounts.get(page) || 0) + 1);
    }

    const pages = Array.from(pageLineCounts.keys()).sort((a, b) => a - b);
    if (pages.length < 2) continue;

    const firstPage = pages[0];
    const lastPage = pages[pages.length - 1];
    const firstCount = pageLineCounts.get(firstPage) || 0;
    const lastCount = pageLineCounts.get(lastPage) || 0;
    const excerpt = blockExcerpt;

    if (cfg.enableOrphan && firstCount < cfg.minLinesPerFragment && canPushIssue('orphan', firstPage)) {
      issues.push({
        id: `orphan-${firstPage}-${excerpt}`,
        type: 'orphan',
        page: firstPage,
        message: `Orphan risk: only ${firstCount} line(s) left at page end.`,
        excerpt,
        severity: firstCount <= 1 ? 'high' : 'medium',
        confidence: excerpt.length > 80 ? 'high' : 'medium',
      });
    }

    if (cfg.enableWidow && lastCount < cfg.minLinesPerFragment && canPushIssue('widow', lastPage)) {
      issues.push({
        id: `widow-${lastPage}-${excerpt}`,
        type: 'widow',
        page: lastPage,
        message: `Widow risk: only ${lastCount} line(s) at page start.`,
        excerpt,
        severity: lastCount <= 1 ? 'high' : 'medium',
        confidence: excerpt.length > 80 ? 'high' : 'medium',
      });
    }
  }

  const headings = Array.from(editorEl.querySelectorAll('h1, h2, h3, h4, h5, h6'));
  if (!cfg.enableHeadingAtPageEnd) return issues.slice(0, 30);

  for (const heading of headings) {
    const rect = heading.getBoundingClientRect();
    if (!rect.height) continue;

    const headingBottomContentY = rect.bottom - editorRect.top - paddingTopPx;
    const remainder = pageContentHeightPx - (headingBottomContentY % pageContentHeightPx);
    if (remainder >= cfg.minLinesAfterHeading * lineHeightPx) continue;

    const page = pageIndexForY(headingBottomContentY);
    if (!canPushIssue('heading_at_page_end', page)) continue;

    issues.push({
      id: `heading-${page}-${excerptFrom(heading)}`,
      type: 'heading_at_page_end',
      page,
      message: 'Heading near page end. Move heading with following text.',
      excerpt: excerptFrom(heading),
      severity: 'high',
      confidence: 'high',
    });
  }

  return issues.slice(0, 30);
};
