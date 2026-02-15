import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyIntentMode } from '../utils/intentClassifier';

test('classifies generation intent when user asks to write new text', () => {
  const mode = classifyIntentMode('Napis mi kratkou povidku o budoucnosti', { isDocumentEmpty: true });
  assert.equal(mode, 'generate');
});

test('classifies edit intent for formatting request on existing document', () => {
  const mode = classifyIntentMode('Uprav sazbu, sjednot nadpisy a oprav seznamy', { isDocumentEmpty: false });
  assert.equal(mode, 'edit');
});

test('classifies sample document generation prompt as generate even when document is not empty', () => {
  const mode = classifyIntentMode('Vytvor novy dokument od nuly a nahrad cely obsah', { isDocumentEmpty: false });
  assert.equal(mode, 'generate');
});
