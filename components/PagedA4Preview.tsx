import React, { useEffect, useState } from 'react';

interface PagedA4PreviewProps {
  html: string;
  title: string;
}

const MM_TO_PX = 96 / 25.4;
const CONTENT_WIDTH_MM = 160;
const CONTENT_HEIGHT_MM = 247;

const contentWidthPx = CONTENT_WIDTH_MM * MM_TO_PX;
const contentHeightPx = CONTENT_HEIGHT_MM * MM_TO_PX;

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
  page.className = 'paged-measure-page';
  page.style.width = `${contentWidthPx}px`;
  page.style.minHeight = `${contentHeightPx}px`;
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

export const PagedA4Preview: React.FC<PagedA4PreviewProps> = ({ html, title }) => {
  const [pages, setPages] = useState<string[]>(['<p></p>']);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setPages(paginateHtml(html));
    }, 120);
    return () => window.clearTimeout(id);
  }, [html]);

  return (
    <div className="paged-preview print:paged-print">
      {pages.map((pageHtml, index) => (
        <section className="a4-sheet" key={`page-${index}`}>
          <header className="a4-sheet-header">
            <span className="a4-sheet-title">{title || 'Untitled Document'}</span>
            <span className="a4-sheet-meta">A4 | 25 mm margins</span>
          </header>

          <article
            className="a4-sheet-body ql-editor"
            dangerouslySetInnerHTML={{ __html: pageHtml }}
          />

          <footer className="a4-sheet-footer">
            <span>DocuMind Layout Preview</span>
            <span>Page {index + 1}</span>
          </footer>
        </section>
      ))}
    </div>
  );
};

