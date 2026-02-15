import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyIntentMode } from '../utils/intentClassifier';

test('classifies generation intent when user asks to write new text', () => {
  const mode = classifyIntentMode('Napiš mi krátkou povídku o budoucnosti', { isDocumentEmpty: true });
  assert.equal(mode, 'generate');
});

test('classifies edit intent for formatting request on existing document', () => {
  const mode = classifyIntentMode('Uprav sazbu, sjednoť nadpisy a oprav seznamy', { isDocumentEmpty: false });
  assert.equal(mode, 'edit');
});
