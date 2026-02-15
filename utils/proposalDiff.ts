export interface BlockDiffItem {
  id: string;
  index: number;
  beforeHtml: string;
  afterHtml: string;
  beforeText: string;
  afterText: string;
  changed: boolean;
}

const normalizeText = (value: string): string =>
  value
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

const htmlToText = (html: string): string => {
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  return normalizeText(tmp.innerText || '');
};

const splitTopLevelBlocks = (html: string): string[] => {
  const root = document.createElement('div');
  root.innerHTML = html;
  const blocks: string[] = [];

  root.childNodes.forEach((node) => {
    if (node.nodeType === Node.ELEMENT_NODE) {
      blocks.push((node as HTMLElement).outerHTML);
      return;
    }
    if (node.nodeType === Node.TEXT_NODE) {
      const text = normalizeText(node.textContent || '');
      if (text) blocks.push(`<p>${text}</p>`);
    }
  });

  return blocks;
};

export const buildBlockDiff = (beforeHtml: string, afterHtml: string): BlockDiffItem[] => {
  const beforeBlocks = splitTopLevelBlocks(beforeHtml);
  const afterBlocks = splitTopLevelBlocks(afterHtml);
  const max = Math.max(beforeBlocks.length, afterBlocks.length);
  const items: BlockDiffItem[] = [];

  for (let i = 0; i < max; i += 1) {
    const before = beforeBlocks[i] || '';
    const after = afterBlocks[i] || '';
    const beforeText = htmlToText(before);
    const afterText = htmlToText(after);
    const changed = beforeText !== afterText || before !== after;
    items.push({
      id: `block-${i}`,
      index: i,
      beforeHtml: before,
      afterHtml: after,
      beforeText,
      afterText,
      changed,
    });
  }

  return items;
};

export const mergeAcceptedBlocks = (
  baseHtml: string,
  candidateHtml: string,
  acceptedIds: Set<string>
): string => {
  const diff = buildBlockDiff(baseHtml, candidateHtml);
  const merged = diff.map((item) => {
    if (!item.changed) return item.beforeHtml || item.afterHtml;
    if (acceptedIds.has(item.id)) return item.afterHtml;
    return item.beforeHtml;
  });
  return merged.filter(Boolean).join('\n') || '<p></p>';
};
