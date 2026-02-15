export type IntentMode = 'generate' | 'edit';

const generateSignals = [
  'napiš',
  'sepiš',
  'vytvoř',
  'vymysli',
  'napsat',
  'create',
  'write',
  'generate',
  'povídku',
  'článek',
  'story',
  'manual',
];

const editSignals = [
  'uprav',
  'oprav',
  'přeformuluj',
  'zlepši',
  'sjednoť',
  'rozlož',
  'sazbu',
  'preflight',
  'zkrať',
  'shrň',
  'edit',
  'fix',
  'rewrite',
];

const normalize = (value: string): string =>
  value
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

const scoreSignals = (text: string, signals: string[]): number =>
  signals.reduce((acc, signal) => (text.includes(signal) ? acc + 1 : acc), 0);

export const classifyIntentMode = (
  prompt: string | undefined,
  options?: { isDocumentEmpty?: boolean }
): IntentMode => {
  const text = normalize(prompt || '');
  const isDocumentEmpty = Boolean(options?.isDocumentEmpty);

  if (!text && isDocumentEmpty) return 'generate';
  if (!text) return 'edit';

  const generateScore = scoreSignals(text, generateSignals) + (isDocumentEmpty ? 1 : 0);
  const editScore = scoreSignals(text, editSignals) + (isDocumentEmpty ? 0 : 1);

  if (generateScore > editScore) return 'generate';
  return 'edit';
};
