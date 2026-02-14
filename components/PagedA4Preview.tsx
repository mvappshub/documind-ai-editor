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

const htmlBlocksFrom = (html: string): string[] => {
  const root = document.createElement('div');
  root.innerHTML = html;

  const blocks: string[] = [];
  root.childNodes.forEach((node) => {
    if (node.nodeType === Node.ELEMENT_NODE) {
      blocks.push((node as HTMLElement).outerHTML);
      return;
    }
    if (node.nodeType === Node.TEXT_NODE) {
      const text = (node.textContent || '').trim();
      if (text) blocks.push(`<p>${text}</p>`);
    }
  });

  return blocks.length ? blocks : ['<p></p>'];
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
  document.body.appendChild(measureRoot);

  const pages: string[] = [];
  const pushPage = () => {
    const markup = page.innerHTML.trim();
    pages.push(markup || '<p></p>');
  };

  for (const blockHtml of blocks) {
    const wrapper = document.createElement('div');
    wrapper.innerHTML = blockHtml;
    const node = wrapper.firstElementChild || document.createElement('p');
    if (!wrapper.firstElementChild) node.textContent = blockHtml;

    page.appendChild(node);

    if (page.scrollHeight > contentHeightPx && page.childElementCount > 1) {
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
