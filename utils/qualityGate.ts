export type GateMode = 'edit' | 'generate';
export interface QualityAssessment {
  score: number;
  issues: string[];
}

const htmlToPlainText = (html: string): string => {
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  return ((tmp.textContent || tmp.innerText || '')).replace(/\s+/g, ' ').trim();
};

const userAllowsCondense = (request?: string): boolean =>
  /(shr(n|ň)|zkr(a|á)t|zestru(c|č)ni|sum(ar|m)|condense|summary|tl;dr|abstrakt|krat(s|š)í)/i.test(
    request || ''
  );

const hasRiskyShrink = (beforeHtml: string, afterHtml: string, request?: string): boolean => {
  if (userAllowsCondense(request)) return false;
  const beforeLen = htmlToPlainText(beforeHtml).length;
  const afterLen = htmlToPlainText(afterHtml).length;
  if (beforeLen < 700) return false;
  return afterLen / Math.max(beforeLen, 1) < 0.72;
};

const countGluedWordArtifacts = (text: string): number => {
  const matches = text.match(/[a-zá-ž][A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ]/g);
  return matches ? matches.length : 0;
};

const tooManyVeryLongParagraphs = (html: string): boolean => {
  const root = document.createElement('div');
  root.innerHTML = html;
  const paragraphs = Array.from(root.querySelectorAll('p'));
  const long = paragraphs.filter((p) => ((p.textContent || '').replace(/\s+/g, ' ').trim().length >= 520)).length;
  return long >= 2;
};

const hasHeadingHierarchyIssue = (html: string): boolean => {
  const root = document.createElement('div');
  root.innerHTML = html;
  const h1 = root.querySelectorAll('h1').length;
  const hasBody = root.querySelectorAll('p,ul,ol,table,blockquote').length > 0;
  return h1 !== 1 || !hasBody;
};

export const validateAiOutput = (
  beforeHtml: string,
  afterHtml: string,
  request?: string,
  mode: GateMode = 'edit'
): string | null => {
  if (hasRiskyShrink(beforeHtml, afterHtml, request)) {
    return 'Změnu jsem neaplikoval, protože by nečekaně zkrátila dokument.';
  }

  const text = htmlToPlainText(afterHtml);
  if (countGluedWordArtifacts(text) >= 3) {
    return 'Změnu jsem neaplikoval, protože výstup obsahuje slepená slova a porušuje čitelnost.';
  }

  if (mode === 'generate' && hasHeadingHierarchyIssue(afterHtml)) {
    return 'Změnu jsem neaplikoval, protože výstup nesplnil minimální strukturální pravidla (H1 + tělo dokumentu).';
  }

  if (tooManyVeryLongParagraphs(afterHtml)) {
    return 'Změnu jsem neaplikoval, protože výstup má příliš dlouhé odstavce a nesplňuje sazební rytmus.';
  }

  return null;
};

export const assessTypesetQuality = (
  beforeHtml: string,
  afterHtml: string,
  request?: string,
  mode: GateMode = 'edit'
): QualityAssessment => {
  let score = 100;
  const issues: string[] = [];

  if (hasRiskyShrink(beforeHtml, afterHtml, request)) {
    score -= 35;
    issues.push('risky_shrink');
  }

  const text = htmlToPlainText(afterHtml);
  const glued = countGluedWordArtifacts(text);
  if (glued > 0) {
    score -= Math.min(20, glued * 4);
    issues.push('glued_words');
  }

  if (mode === 'generate' && hasHeadingHierarchyIssue(afterHtml)) {
    score -= 20;
    issues.push('heading_hierarchy');
  }

  if (tooManyVeryLongParagraphs(afterHtml)) {
    score -= 20;
    issues.push('long_paragraphs');
  }

  return {
    score: Math.max(0, Math.min(100, score)),
    issues,
  };
};
