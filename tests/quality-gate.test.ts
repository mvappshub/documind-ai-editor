import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { assessTypesetQuality, validateAiOutput } from '../utils/qualityGate';

const setupDom = () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>');
  (globalThis as any).window = dom.window;
  (globalThis as any).document = dom.window.document;
};

test('blocks destructive shrink when user did not ask for summarization', () => {
  setupDom();
  const before = `<h1>Dokument</h1><p>${'Dlouhý text. '.repeat(160)}</p>`;
  const after = '<h1>Dokument</h1><p>Krátké shrnutí.</p>';
  const result = validateAiOutput(before, after, 'uprav styl a sazbu', 'edit');
  assert.match(result || '', /nečekaně zkrátila dokument/);
});

test('allows shrink when user explicitly asks for summary', () => {
  setupDom();
  const before = `<h1>Dokument</h1><p>${'Dlouhý text. '.repeat(160)}</p>`;
  const after = '<h1>Dokument</h1><p>Krátké shrnutí.</p>';
  const result = validateAiOutput(before, after, 'prosím shrň text', 'edit');
  assert.equal(result, null);
});

test('returns quality score and issues for problematic output', () => {
  setupDom();
  const before = `<h1>Dokument</h1><p>${'Dlouhý text. '.repeat(160)}</p>`;
  const after = '<h2>Nadpis</h2><p>KategoriePovolene tagy.</p><p>' + 'x '.repeat(800) + '</p><p>' + 'y '.repeat(800) + '</p>';
  const quality = assessTypesetQuality(before, after, 'uprav', 'generate');
  assert.ok(quality.score < 100);
  assert.ok(quality.issues.length > 0);
});
