import React, { useEffect, useRef, useState } from 'react';
import { A4_LAYOUT, contentHeightMm, contentWidthMm } from '../constants/layout';
import type { PageNumberFormat, PagedLayoutPolicy } from '../types/pagedPolicy';
import { renderMermaidPlaceholders } from '../utils/mermaidRender';

interface PagedA4PreviewProps {
  html: string;
  title: string;
  policy: PagedLayoutPolicy;
  editable?: boolean;
  onChangeHtml?: (html: string) => void;
  toolbarCommand?: { id: number; command: string; value?: string } | null;
}

const MM_TO_PX = 96 / 25.4;
const contentWidthPx = contentWidthMm * MM_TO_PX;
const contentHeightPx = contentHeightMm * MM_TO_PX;
const MAX_TEXT_CHARS_PER_PAGE_BLOCK = 420;
let mermaidInitialized = false;

type BlockKind = 'heading' | 'caption' | 'table' | 'list' | 'blockquote' | 'pre' | 'paragraph' | 'other';

interface LayoutBlock {
  html: string;
  kind: BlockKind;
  keepWithNext: boolean;
  keepTogether: boolean;
}

const captionPattern = /^(tabulka|table|obrázek|obrazek|figure|graf)\b/i;
const escapeHtml = (value: string): string =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

const classifyElement = (el: HTMLElement): LayoutBlock => {
  const tag = el.tagName.toLowerCase();
  const text = (el.textContent || '').trim();
  const isHeading = /^h[1-6]$/.test(tag);
  const isList = tag === 'ul' || tag === 'ol';
  const isCaption = tag === 'p' && captionPattern.test(text);

  let kind: BlockKind = 'other';
  if (isHeading) kind = 'heading';
  else if (isCaption) kind = 'caption';
  else if (tag === 'table') kind = 'table';
  else if (isList) kind = 'list';
  else if (tag === 'blockquote') kind = 'blockquote';
  else if (tag === 'pre') kind = 'pre';
  else if (tag === 'p' || tag === 'li') kind = 'paragraph';

  const keepWithNext = isHeading || isCaption;
  const keepTogether = tag === 'table' || isList || tag === 'blockquote' || tag === 'pre';

  return {
    html: el.outerHTML,
    kind,
    keepWithNext,
    keepTogether,
  };
};

const htmlBlocksFrom = (html: string): LayoutBlock[] => {
  const root = document.createElement('div');
  root.innerHTML = html;

  const blocks: LayoutBlock[] = [];
  root.childNodes.forEach((node) => {
    if (node.nodeType === Node.ELEMENT_NODE) {
      blocks.push(classifyElement(node as HTMLElement));
      return;
    }
    if (node.nodeType === Node.TEXT_NODE) {
      const text = (node.textContent || '').trim();
      if (text) {
        blocks.push({
          html: `<p>${text}</p>`,
          kind: 'paragraph',
          keepWithNext: false,
          keepTogether: false,
        });
      }
    }
  });

  return blocks.length
    ? (() => {
        for (let i = 0; i < blocks.length - 1; i += 1) {
          const current = blocks[i];
          const next = blocks[i + 1];
          const currentTag = current.html.match(/^<([a-z0-9]+)/i)?.[1]?.toLowerCase() || '';
          // Keep intro paragraph/caption attached to a following table/list block for better page logic.
          if (
            (current.kind === 'paragraph' || current.kind === 'caption') &&
            ['table', 'list', 'blockquote', 'pre'].includes(next.kind) &&
            currentTag === 'p'
          ) {
            current.keepWithNext = true;
          }
        }
        return blocks;
      })()
    : [{
        html: '<p></p>',
        kind: 'paragraph',
        keepWithNext: false,
        keepTogether: false,
      }];
};

const splitOversizedTextBlock = (block: LayoutBlock): LayoutBlock[] => {
  if (!['paragraph', 'caption', 'other'].includes(block.kind)) return [block];

  const wrapper = document.createElement('div');
  wrapper.innerHTML = block.html;
  const node = wrapper.firstElementChild as HTMLElement | null;
  if (!node) return [block];

  const tag = node.tagName.toLowerCase();
  if (/^h[1-6]$/.test(tag)) return [block];

  const text = (node.textContent || '').replace(/\s+/g, ' ').trim();
  if (text.length < 800) return [block];

  const units = text
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (units.length < 2) return [block];

  const chunks: string[] = [];
  let current = '';
  for (const unit of units) {
    const next = current ? `${current} ${unit}` : unit;
    if (next.length > MAX_TEXT_CHARS_PER_PAGE_BLOCK && current) {
      chunks.push(current);
      current = unit;
      continue;
    }
    current = next;
  }
  if (current) chunks.push(current);
  if (chunks.length < 2) return [block];

  return chunks.map((chunk) => ({
    html: `<${tag}>${escapeHtml(chunk)}</${tag}>`,
    kind: 'paragraph',
    keepWithNext: false,
    keepTogether: false,
  }));
};

const paginateHtml = (html: string): string[] => {
  const queue = [...htmlBlocksFrom(html)];

  const measureRoot = document.createElement('div');
  measureRoot.style.position = 'fixed';
  measureRoot.style.left = '-100000px';
  measureRoot.style.top = '0';
  measureRoot.style.width = `${contentWidthPx}px`;
  measureRoot.style.visibility = 'hidden';
  measureRoot.style.pointerEvents = 'none';
  measureRoot.style.zIndex = '-1';

  const page = document.createElement('div');
  page.className = 'paged-measure-page ql-editor';
  page.style.width = `${contentWidthPx}px`;
  page.style.padding = '0';
  page.style.margin = '0';
  page.style.fontSize = '16px';
  page.style.lineHeight = '1.6';
  page.style.fontFamily = 'Inter, sans-serif';
  page.style.boxSizing = 'border-box';
  measureRoot.appendChild(page);

  const probe = document.createElement('div');
  probe.className = 'paged-measure-page ql-editor';
  probe.style.width = `${contentWidthPx}px`;
  probe.style.padding = '0';
  probe.style.margin = '0';
  probe.style.fontSize = '16px';
  probe.style.lineHeight = '1.6';
  probe.style.fontFamily = 'Inter, sans-serif';
  probe.style.boxSizing = 'border-box';
  measureRoot.appendChild(probe);

  document.body.appendChild(measureRoot);

  const pages: string[] = [];
  const pushPage = () => {
    const markup = page.innerHTML.trim();
    pages.push(markup || '<p></p>');
  };

  const heightCache = new Map<string, number>();
  const measureBlockHeight = (blockHtml: string): number => {
    const cached = heightCache.get(blockHtml);
    if (cached !== undefined) return cached;
    probe.innerHTML = blockHtml;
    const measured = probe.scrollHeight;
    heightCache.set(blockHtml, measured);
    return measured;
  };

  while (queue.length > 0) {
    const block = queue.shift() as LayoutBlock;
    const split = splitOversizedTextBlock(block);
    if (split.length > 1) {
      queue.unshift(...split);
      continue;
    }

    const blockHeight = measureBlockHeight(block.html);
    const effectiveKeepTogether = block.keepTogether && blockHeight <= contentHeightPx * 0.92;
    let bundleHeight = blockHeight;
    if (block.keepWithNext) {
      let lookahead = 0;
      let chainBlock: LayoutBlock = block;
      while (chainBlock.keepWithNext && queue[lookahead]) {
        const linked = queue[lookahead];
        bundleHeight += measureBlockHeight(linked.html);
        chainBlock = linked;
        lookahead += 1;
      }
    }

    if (page.childElementCount > 0 && page.scrollHeight + bundleHeight > contentHeightPx) {
      pushPage();
      page.innerHTML = '';
    }

    const wrapper = document.createElement('div');
    wrapper.innerHTML = block.html;
    const node = wrapper.firstElementChild || document.createElement('p');
    if (!wrapper.firstElementChild) node.textContent = block.html;
    node.classList.add('layout-block');
    node.classList.add(`layout-block-${block.kind}`);
    if (block.keepWithNext) node.classList.add('layout-keep-with-next');
    if (block.keepTogether) node.classList.add('layout-keep-together');

    page.appendChild(node);

    if (page.scrollHeight > contentHeightPx && page.childElementCount > 1 && !effectiveKeepTogether) {
      page.removeChild(node);
      pushPage();
      page.innerHTML = '';
      page.appendChild(node);
    } else if (page.scrollHeight > contentHeightPx && page.childElementCount === 1) {
      const fallbackSplit = splitOversizedTextBlock(block);
      if (fallbackSplit.length > 1) {
        page.innerHTML = '';
        queue.unshift(...fallbackSplit);
      }
    }
  }

  pushPage();
  document.body.removeChild(measureRoot);

  const cleaned = pages.filter((markup) => {
    const tmp = document.createElement('div');
    tmp.innerHTML = markup;
    const text = (tmp.textContent || '').replace(/\u00a0/g, ' ').trim();
    const hasStructuredContent = Boolean(tmp.querySelector('table,ul,ol,blockquote,pre,img,hr'));
    return text.length > 0 || hasStructuredContent;
  });

  return cleaned.length ? cleaned : ['<p></p>'];
};

export const PagedA4Preview: React.FC<PagedA4PreviewProps> = ({
  html,
  title,
  policy,
  editable = false,
  onChangeHtml,
  toolbarCommand = null,
}) => {
  const [pages, setPages] = useState<string[]>(['<p></p>']);
  const rootRef = useRef<HTMLDivElement>(null);
  const activeBodyRef = useRef<HTMLElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setPages(paginateHtml(html));
    }, 120);
    return () => window.clearTimeout(id);
  }, [html]);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      if (!rootRef.current) return;
      const hasMermaid = Boolean(rootRef.current.querySelector('[data-diagram-type="mermaid"]'));
      if (!hasMermaid) return;

      try {
        const mermaidModule = await import('mermaid');
        const mermaid = mermaidModule.default;
        if (!mermaidInitialized) {
          mermaid.initialize({
            startOnLoad: false,
            securityLevel: 'strict',
            theme: 'neutral',
          });
          mermaidInitialized = true;
        }
        if (cancelled || !rootRef.current) return;
        await renderMermaidPlaceholders(rootRef.current, mermaid);
      } catch {
        // Keep diagram placeholders if render fails.
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [pages]);

  useEffect(() => {
    if (!editable) return;
    const onSelectionChange = () => snapshotSelection();
    document.addEventListener('selectionchange', onSelectionChange);
    return () => document.removeEventListener('selectionchange', onSelectionChange);
  }, [editable]);

  useEffect(() => {
    if (!toolbarCommand) return;
    runCommand(toolbarCommand.command, toolbarCommand.value);
  }, [toolbarCommand?.id]);

  const emitJoinedHtml = () => {
    if (!editable || !onChangeHtml || !rootRef.current) return;
    const bodies = Array.from(rootRef.current.querySelectorAll('.a4-sheet-body'));
    const joined = bodies
      .map((body) => (body as HTMLElement).innerHTML.trim())
      .filter(Boolean)
      .join('\n');
    onChangeHtml(joined || '<p></p>');
  };

  const canFormatSelection = (): boolean => {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return false;
    const anchorNode = selection.anchorNode;
    if (!anchorNode || !rootRef.current) return false;
    const element = anchorNode.nodeType === Node.ELEMENT_NODE
      ? (anchorNode as HTMLElement)
      : (anchorNode.parentElement as HTMLElement | null);
    if (!element) return false;
    const body = element.closest('.a4-sheet-body') as HTMLElement | null;
    if (!body || !rootRef.current.contains(body)) return false;
    activeBodyRef.current = body;
    return true;
  };

  const restoreSavedSelection = (): boolean => {
    const selection = window.getSelection();
    if (!selection) return false;
    if (savedRangeRef.current) {
      selection.removeAllRanges();
      selection.addRange(savedRangeRef.current);
      return true;
    }
    return canFormatSelection();
  };

  const snapshotSelection = () => {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return;
    const range = selection.getRangeAt(0);
    const anchorNode = range.startContainer;
    const element = anchorNode.nodeType === Node.ELEMENT_NODE
      ? (anchorNode as HTMLElement)
      : (anchorNode.parentElement as HTMLElement | null);
    if (!element || !rootRef.current) return;
    const body = element.closest('.a4-sheet-body') as HTMLElement | null;
    if (!body || !rootRef.current.contains(body)) return;
    activeBodyRef.current = body;
    savedRangeRef.current = range.cloneRange();
  };

  const runCommand = (command: string, value?: string) => {
    if (!editable) return;
    if (!restoreSavedSelection()) {
      const fallbackBody = activeBodyRef.current || (rootRef.current?.querySelector('.a4-sheet-body') as HTMLElement | null);
      if (!fallbackBody) return;
      fallbackBody.focus();
      const range = document.createRange();
      range.selectNodeContents(fallbackBody);
      range.collapse(false);
      const selection = window.getSelection();
      if (!selection) return;
      selection.removeAllRanges();
      selection.addRange(range);
      savedRangeRef.current = range.cloneRange();
    }
    document.execCommand('styleWithCSS', false, 'false');
    document.execCommand(command, false, value);
    snapshotSelection();
    emitJoinedHtml();
  };

  const onEditorFocus = (event: React.FocusEvent<HTMLElement>) => {
    activeBodyRef.current = event.currentTarget;
  };

  const toRoman = (num: number): string => {
    if (num <= 0) return `${num}`;
    const map: Array<[number, string]> = [
      [1000, 'M'],
      [900, 'CM'],
      [500, 'D'],
      [400, 'CD'],
      [100, 'C'],
      [90, 'XC'],
      [50, 'L'],
      [40, 'XL'],
      [10, 'X'],
      [9, 'IX'],
      [5, 'V'],
      [4, 'IV'],
      [1, 'I'],
    ];

    let rest = num;
    let out = '';
    for (const [value, token] of map) {
      while (rest >= value) {
        out += token;
        rest -= value;
      }
    }
    return out;
  };

  const formatPageNumber = (value: number, format: PageNumberFormat): string => {
    if (format === 'arabic') return `${value}`;
    const roman = toRoman(value);
    return format === 'roman-upper' ? roman : roman.toLowerCase();
  };

  const renderTemplate = (template: string, pageNumber: string): string =>
    template
      .replaceAll('{title}', title || 'Untitled Document')
      .replaceAll('{page}', pageNumber);

  return (
    <div className="paged-preview print:paged-print" ref={rootRef}>
      {pages.map((pageHtml, index) => (
        (() => {
          const isFirstPage = index === 0;
          const numericPage = Math.max(1, policy.startPageNumber) + index;
          const pageNumber = formatPageNumber(numericPage, policy.pageNumberFormat);
          const showHeader = policy.showHeader && (!isFirstPage || policy.showHeaderOnFirstPage);
          const showFooter = policy.showFooter && (!isFirstPage || policy.showFooterOnFirstPage);
          const rightHeaderFallback = `A4 | ${A4_LAYOUT.marginLeftMm} mm`;

          return (
            <section className="a4-sheet" key={`page-${index}`}>
              {showHeader ? (
                <header className="a4-sheet-header">
                  <span className="a4-sheet-title">
                    {renderTemplate(policy.leftHeaderTemplate || '{title}', pageNumber)}
                  </span>
                  <span className="a4-sheet-meta">
                    {renderTemplate(policy.rightHeaderTemplate || rightHeaderFallback, pageNumber)}
                  </span>
                </header>
              ) : (
                <header className="a4-sheet-header a4-sheet-header-empty"></header>
              )}

              <article
                className="a4-sheet-body ql-editor"
                dangerouslySetInnerHTML={{ __html: pageHtml }}
                contentEditable={editable}
                suppressContentEditableWarning={editable}
                onBlur={editable ? emitJoinedHtml : undefined}
                onFocus={editable ? onEditorFocus : undefined}
                onMouseUp={editable ? snapshotSelection : undefined}
                onKeyUp={editable ? snapshotSelection : undefined}
              />

              {showFooter ? (
                <footer className="a4-sheet-footer">
                  <span>{renderTemplate(policy.leftFooterTemplate || '', pageNumber)}</span>
                  <span>{renderTemplate(policy.rightFooterTemplate || '{page}', pageNumber)}</span>
                </footer>
              ) : (
                <footer className="a4-sheet-footer a4-sheet-footer-empty"></footer>
              )}
            </section>
          );
        })()
      ))}
    </div>
  );
};
