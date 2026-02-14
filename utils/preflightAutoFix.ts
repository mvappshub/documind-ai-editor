const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const applyHeadingPageEndFix = (html: string, headingExcerpt: string): string => {
  const excerpt = (headingExcerpt || '').trim();
  if (!excerpt) return html;

  const pattern = new RegExp(`(<h[1-6][^>]*>\\s*${escapeRegExp(excerpt)}\\s*</h[1-6]>)`, 'i');
  if (!pattern.test(html)) return html;

  return html.replace(pattern, `<p>&nbsp;</p>$1`);
};

