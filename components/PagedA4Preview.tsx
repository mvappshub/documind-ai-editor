import React, { useEffect, useState } from 'react';
import { A4_LAYOUT, contentHeightMm, contentWidthMm } from '../constants/layout';
import type { PageNumberFormat, PagedLayoutPolicy } from '../types/pagedPolicy';

interface PagedA4PreviewProps {
  html: string;
  title: string;
  policy: PagedLayoutPolicy;
}

const MM_TO_PX = 96 / 25.4;
const contentWidthPx = contentWidthMm * MM_TO_PX;
const contentHeightPx = contentHeightMm * MM_TO_PX;

type BlockKind = 'heading' | 'caption' | 'table' | 'list' | 'blockquote' | 'pre' | 'paragraph' | 'other';

interface LayoutBlock {
  html: string;
  kind: BlockKind;
  keepWithNext: boolean;
  keepTogether: boolean;
}

const captionPattern = /^(tabulka|table|obrázek|obrazek|figure|graf)\b/i;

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
    ? blocks
    : [{
        html: '<p></p>',
        kind: 'paragraph',
        keepWithNext: false,
        keepTogether: false,
      }];
};

const paginateHtml = (html: string): string[] => {
  const blocks = htmlBlocksFrom(html);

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

  for (let index = 0; index < blocks.length; index += 1) {
    const block = blocks[index];
    const next = blocks[index + 1];
    const bundleHeight =
      block.keepWithNext && next
        ? measureBlockHeight(block.html) + measureBlockHeight(next.html)
        : measureBlockHeight(block.html);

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

    if (page.scrollHeight > contentHeightPx && page.childElementCount > 1 && !block.keepTogether) {
      page.removeChild(node);
      pushPage();
      page.innerHTML = '';
      page.appendChild(node);
    }
  }

  pushPage();
  document.body.removeChild(measureRoot);

  return pages;
};

export const PagedA4Preview: React.FC<PagedA4PreviewProps> = ({ html, title, policy }) => {
  const [pages, setPages] = useState<string[]>(['<p></p>']);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setPages(paginateHtml(html));
    }, 120);
    return () => window.clearTimeout(id);
  }, [html]);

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
    <div className="paged-preview print:paged-print">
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
              />

              {showFooter ? (
                <footer className="a4-sheet-footer">
                  <span>{renderTemplate(policy.leftFooterTemplate || 'DocuMind Layout Preview', pageNumber)}</span>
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
