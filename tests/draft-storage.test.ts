import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { clearDraft, loadDraft, saveDraft } from '../utils/draftStorage';

const setupDom = () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost' });
  (globalThis as any).window = dom.window;
  (globalThis as any).document = dom.window.document;
  (globalThis as any).localStorage = dom.window.localStorage;
};

test('persists and restores draft content and filename', () => {
  setupDom();
  clearDraft();

  saveDraft({ fileName: 'Test', content: '<p>Ahoj</p>' });
  const draft = loadDraft();

  assert.equal(draft?.fileName, 'Test');
  assert.equal(draft?.content, '<p>Ahoj</p>');
  assert.equal(typeof draft?.savedAt, 'number');

  clearDraft();
  assert.equal(loadDraft(), null);
});

test('returns null for corrupted local payload', () => {
  setupDom();
  localStorage.setItem('documind_draft_v1', '{bad-json');
  assert.equal(loadDraft(), null);
});
