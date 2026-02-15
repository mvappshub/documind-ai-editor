type TypesetMode = 'edit' | 'generate';

const stopWords = new Set([
  'a', 'i', 'o', 'u', 's', 'z', 'v', 'k', 'na', 'do', 'od', 'po', 'pro', 'se', 'si', 'je', 'jsou',
  'aby', 'který', 'ktera', 'které', 'ktere', 'to', 'ten', 'ta', 'toho', 'tomu', 'mi', 'mne',
  'uprav', 'prosím', 'napiš', 'napiš', 'text', 'dokument', 'udělej', 'upravit', 'formatuj',
]);

const normalizeText = (value: string): string =>
  value
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

const normalizeWhitespace = (value: string): string =>
  value.replace(/\s+/g, ' ').trim();

const extractKeywords = (prompt?: string): string[] => {
  if (!prompt) return [];
  const tokens = (prompt.toLowerCase().match(/[a-zá-ž0-9]+/gi) || [])
    .map((token) => token.trim())
    .filter((token) => token.length >= 4 && !stopWords.has(token));
  return Array.from(new Set(tokens)).slice(0, 12);
};

const hasGlobalIntent = (prompt?: string): boolean =>
  /(cel[ýy]\s+dokument|v[šs]echny|glob[aá]ln|kompletn[ěe]|celkov[ěe]|fin[aá]ln[ií]|preflight|sjedno[tť]|v[šs]ude)/i.test(
    prompt || ''
  );

interface HtmlBlock {
  html: string;
  text: string;
}

const toBlocks = (html: string): HtmlBlock[] => {
  const root = document.createElement('div');
  root.innerHTML = html;

  const blocks: HtmlBlock[] = [];
  root.childNodes.forEach((node) => {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement;
      blocks.push({
        html: el.outerHTML,
        text: normalizeText(el.textContent || ''),
      });
    } else if (node.nodeType === Node.TEXT_NODE) {
      const text = normalizeText(node.textContent || '');
      if (text) {
        blocks.push({
          html: `<p>${text}</p>`,
          text,
        });
      }
    }
  });

  return blocks;
};

const containsKeyword = (text: string, keywords: string[]): boolean =>
  keywords.some((keyword) => text.includes(keyword));

export const applyScopedPatch = (beforeHtml: string, candidateHtml: string, prompt?: string): string => {
  if (!beforeHtml.trim()) return candidateHtml;
  if (hasGlobalIntent(prompt)) return candidateHtml;

  const keywords = extractKeywords(prompt);
  if (keywords.length === 0) return candidateHtml;

  const beforeBlocks = toBlocks(beforeHtml);
  const candidateBlocks = toBlocks(candidateHtml);
  if (beforeBlocks.length === 0 || candidateBlocks.length === 0) return candidateHtml;

  const candidateRelevant = candidateBlocks.filter((block) => containsKeyword(block.text, keywords));
  if (candidateRelevant.length === 0) {
    return beforeHtml;
  }

  let replacementIndex = 0;
  const merged = beforeBlocks.map((block) => {
    if (!containsKeyword(block.text, keywords)) return block.html;
    const replacement = candidateRelevant[Math.min(replacementIndex, candidateRelevant.length - 1)];
    replacementIndex += 1;
    return replacement.html;
  });

  return merged.join('\n');
};

const splitLongParagraph = (el: HTMLElement): HTMLElement[] => {
  const text = normalizeWhitespace(el.textContent || '');
  if (text.length < 480) return [el];

  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((item) => item.trim())
    .filter(Boolean);

  if (sentences.length < 3) return [el];

  const chunks: string[] = [];
  let current: string[] = [];

  for (const sentence of sentences) {
    current.push(sentence);
    const currentLen = current.join(' ').length;
    if (current.length >= 2 && currentLen >= 220) {
      chunks.push(current.join(' '));
      current = [];
    }
  }
  if (current.length > 0) chunks.push(current.join(' '));

  if (chunks.length < 2) return [el];

  return chunks.map((chunk) => {
    const p = document.createElement('p');
    p.textContent = chunk;
    return p;
  });
};

const fixCzechMicroTypographyText = (value: string): string => {
  return value
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/([(\[{])\s+/g, '$1')
    .replace(/\s+([)\]}])/g, '$1')
    .replace(/\s*-\s*/g, ' – ')
    .replace(/\s{2,}/g, ' ')
    .replace(/"\s*([^"]+)\s*"/g, (_, inner: string) => `„${inner.trim()}“`);
};

const applyCzechMicroTypography = (root: HTMLElement) => {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    const textNode = node as Text;
    textNode.textContent = fixCzechMicroTypographyText(textNode.textContent || '');
    node = walker.nextNode();
  }
};

const normalizeListParagraphs = (root: HTMLElement) => {
  const children = Array.from(root.children);
  let i = 0;

  while (i < children.length) {
    const el = children[i];
    if (el.tagName.toLowerCase() !== 'p') {
      i += 1;
      continue;
    }

    const text = (el.textContent || '').trim();
    const bulletMatch = text.match(/^[-*•]\s+(.+)$/);
    const orderedMatch = text.match(/^\d+[.)]\s+(.+)$/);
    if (!bulletMatch && !orderedMatch) {
      i += 1;
      continue;
    }

    const isOrdered = Boolean(orderedMatch);
    const list = document.createElement(isOrdered ? 'ol' : 'ul');
    let cursorIndex = i;

    while (cursorIndex < children.length) {
      const current = children[cursorIndex];
      if (current.tagName.toLowerCase() !== 'p') break;
      const currentText = (current.textContent || '').trim();
      const currentBullet = currentText.match(/^[-*•]\s+(.+)$/);
      const currentOrdered = currentText.match(/^\d+[.)]\s+(.+)$/);

      if (isOrdered && !currentOrdered) break;
      if (!isOrdered && !currentBullet) break;

      const li = document.createElement('li');
      li.textContent = isOrdered ? (currentOrdered?.[1] || '') : (currentBullet?.[1] || '');
      list.appendChild(li);
      cursorIndex += 1;
    }

    el.replaceWith(list);
    for (let removeIndex = i + 1; removeIndex < cursorIndex; removeIndex += 1) {
      children[removeIndex].remove();
    }
    i += 1;
  }
};

const normalizePipeTableParagraphs = (root: HTMLElement) => {
  const paragraphs = Array.from(root.querySelectorAll('p'));
  let i = 0;
  while (i < paragraphs.length) {
    const p = paragraphs[i];
    const line = (p.textContent || '').trim();
    if (!line.includes('|')) {
      i += 1;
      continue;
    }

    const rows: string[][] = [];
    let j = i;
    while (j < paragraphs.length) {
      const rowLine = (paragraphs[j].textContent || '').trim();
      if (!rowLine.includes('|')) break;
      const cells = rowLine
        .split('|')
        .map((cell) => cell.trim())
        .filter(Boolean);
      if (cells.length < 2) break;
      rows.push(cells);
      j += 1;
    }

    if (rows.length < 2) {
      i += 1;
      continue;
    }

    const columnCount = rows[0].length;
    if (!rows.every((row) => row.length === columnCount)) {
      i = j;
      continue;
    }

    const table = document.createElement('table');
    const thead = document.createElement('thead');
    const tbody = document.createElement('tbody');

    const headerRow = document.createElement('tr');
    rows[0].forEach((cell) => {
      const th = document.createElement('th');
      th.textContent = cell;
      headerRow.appendChild(th);
    });
    thead.appendChild(headerRow);

    rows.slice(1).forEach((row) => {
      const tr = document.createElement('tr');
      row.forEach((cell) => {
        const td = document.createElement('td');
        td.textContent = cell;
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });

    table.appendChild(thead);
    table.appendChild(tbody);
    paragraphs[i].replaceWith(table);
    for (let removeIndex = i + 1; removeIndex < j; removeIndex += 1) {
      paragraphs[removeIndex].remove();
    }
    i = j;
  }
};

const enforceHeadingRules = (root: HTMLElement, fallbackTitle: string) => {
  const h1Nodes = Array.from(root.querySelectorAll('h1'));
  if (h1Nodes.length === 0) {
    const h1 = document.createElement('h1');
    h1.textContent = fallbackTitle || 'Dokument';
    root.prepend(h1);
  } else if (h1Nodes.length > 1) {
    h1Nodes.slice(1).forEach((node) => {
      const h2 = document.createElement('h2');
      h2.innerHTML = node.innerHTML;
      node.replaceWith(h2);
    });
  }

  let previousLevel = 1;
  const headings = Array.from(root.querySelectorAll('h1,h2,h3,h4,h5,h6'));
  headings.forEach((heading) => {
    const level = Number(heading.tagName.slice(1));
    if (level > previousLevel + 1) {
      const fixedLevel = previousLevel + 1;
      const replacement = document.createElement(`h${fixedLevel}`);
      replacement.innerHTML = heading.innerHTML;
      heading.replaceWith(replacement);
      previousLevel = fixedLevel;
      return;
    }
    previousLevel = level;
    heading.classList.add('layout-keep-with-next');
  });
};

const fixGluedWords = (root: HTMLElement) => {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    const textNode = node as Text;
    textNode.textContent = (textNode.textContent || '').replace(
      /([a-zá-ž])([A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ])/g,
      '$1 $2'
    );
    node = walker.nextNode();
  }
};

export const enforceTypesetRules = (html: string, fallbackTitle: string, mode: TypesetMode): string => {
  const root = document.createElement('div');
  root.innerHTML = html;

  enforceHeadingRules(root, fallbackTitle);
  fixGluedWords(root);
  normalizeListParagraphs(root);
  normalizePipeTableParagraphs(root);
  applyCzechMicroTypography(root);

  const paragraphs = Array.from(root.querySelectorAll('p'));
  paragraphs.forEach((p) => {
    const parts = splitLongParagraph(p);
    if (parts.length === 1) return;
    let anchor: Element = p;
    parts.forEach((part, index) => {
      if (index === 0) {
        anchor.replaceWith(part);
        anchor = part;
      } else {
        anchor.insertAdjacentElement('afterend', part);
        anchor = part;
      }
    });
  });

  if (mode === 'generate') {
    const hasList = root.querySelector('ul,ol');
    if (!hasList) {
      const allParagraphs = Array.from(root.querySelectorAll('p'));
      if (allParagraphs.length >= 5) {
        const idx = Math.min(2, allParagraphs.length - 1);
        const p = allParagraphs[idx];
        const ul = document.createElement('ul');
        const li = document.createElement('li');
        li.textContent = p.textContent || '';
        ul.append(li);
        p.replaceWith(ul);
      }
    }
  }

  const cleaned = root.innerHTML.replace(/\n{3,}/g, '\n\n').trim();
  return cleaned || `<h1>${fallbackTitle || 'Dokument'}</h1><p></p>`;
};
