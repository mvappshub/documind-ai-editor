import { markdownToHtml } from './markdownToHtml';

const escapeHtml = (value: string): string =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

const allowedTags = new Set([
  'h1', 'h2', 'h3', 'p', 'ul', 'ol', 'li', 'blockquote',
  'table', 'thead', 'tbody', 'tr', 'th', 'td',
  'strong', 'em', 'code', 'br',
]);

const hasHtmlTag = (value: string): boolean => /<\s*[a-z][^>]*>/i.test(value);

const sanitizeHtml = (value: string, fallbackTitle: string): string => {
  let cleaned = value
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '')
    .replace(/<(\/?)\s*(div|section|article)\b[^>]*>/gi, '<$1p>');

  cleaned = cleaned
    .replace(/<([a-z0-9]+)([^>]*)>/gi, (match, rawTag: string, rawAttrs: string) => {
      const tag = rawTag.toLowerCase();
      if (!allowedTags.has(tag)) return '';

      const attrs = rawAttrs
        .replace(/\s+on[a-z]+\s*=\s*(".*?"|'.*?'|[^\s>]+)/gi, '')
        .replace(/\s+style\s*=\s*(".*?"|'.*?'|[^\s>]+)/gi, '')
        .replace(/\s+class\s*=\s*(".*?"|'.*?'|[^\s>]+)/gi, '');

      return `<${tag}${attrs}>`;
    })
    .replace(/<\/([a-z0-9]+)>/gi, (match, rawTag: string) => {
      const tag = rawTag.toLowerCase();
      return allowedTags.has(tag) ? `</${tag}>` : '';
    })
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (!cleaned) {
    return `<h1>${escapeHtml(fallbackTitle || 'Dokument')}</h1><p></p>`;
  }

  if (!/<h1[\s>]/i.test(cleaned)) {
    return `<h1>${escapeHtml(fallbackTitle || 'Dokument')}</h1>\n${cleaned}`;
  }

  return cleaned;
};

const isSectionHeading = (line: string): boolean => {
  if (!line) return false;
  if (line.length > 72) return false;
  if (/^[\d]+[.)]\s+/.test(line)) return false;
  if (/^[-*•]\s+/.test(line)) return false;
  if (/[.!?;:]$/.test(line)) return false;
  return true;
};

const plainTextToMarkdown = (value: string, fallbackTitle: string): string => {
  const lines = value
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim());

  const firstNonEmpty = lines.find((line) => line.length > 0) || fallbackTitle || 'Dokument';
  const title = fallbackTitle || firstNonEmpty || 'Dokument';
  const out: string[] = [`# ${title}`];

  let started = false;
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      if (started && out[out.length - 1] !== '') out.push('');
      continue;
    }

    if (!started && line.toLowerCase() === title.toLowerCase()) {
      started = true;
      continue;
    }
    started = true;

    const ordered = line.match(/^\d+[.)]\s+(.+)$/);
    if (ordered) {
      out.push(`1. ${ordered[1]}`);
      continue;
    }

    const bullet = line.match(/^[-*•]\s+(.+)$/);
    if (bullet) {
      out.push(`- ${bullet[1]}`);
      continue;
    }

    if (isSectionHeading(line)) {
      out.push(`## ${line}`);
      continue;
    }

    out.push(line);
  }

  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
};

export const aiResponseToEditorHtml = (raw: string, fallbackTitle: string): string => {
  const source = (raw || '').trim();
  if (!source) return `<h1>${escapeHtml(fallbackTitle || 'Dokument')}</h1><p></p>`;

  if (hasHtmlTag(source)) {
    return sanitizeHtml(source, fallbackTitle);
  }

  const markdown = plainTextToMarkdown(source, fallbackTitle);
  return sanitizeHtml(markdownToHtml(markdown), fallbackTitle);
};

