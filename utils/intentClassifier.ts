export type IntentMode = 'generate' | 'edit';

const generateSignals = [
  'napis',
  'sepis',
  'vytvor',
  'vymysli',
  'vygeneruj',
  'novy dokument',
  'od nuly',
  'nahrad cely obsah',
  'create',
  'write',
  'generate',
  'story',
  'manual',
  'clanek',
];

const editSignals = [
  'uprav',
  'oprav',
  'preformuluj',
  'zlepsi',
  'sjednot',
  'rozloz',
  'sazbu',
  'preflight',
  'zkrat',
  'shrn',
  'edit',
  'fix',
  'rewrite',
];

const normalize = (value: string): string =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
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
