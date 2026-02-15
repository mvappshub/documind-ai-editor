import test from 'node:test';
import assert from 'node:assert/strict';
import { applyHeadingPageEndFix, applyWidowOrphanFix } from '../utils/preflightAutoFix';

test('inserts soft break before matching heading', () => {
  const html = '<h1>Titul</h1><p>Text</p><h2>7. Distribuce</h2><p>Další odstavec</p>';
  const result = applyHeadingPageEndFix(html, '7. Distribuce');

  assert.match(result, /<p>&nbsp;<\/p>\s*<h2>7\. Distribuce<\/h2>/);
});

test('keeps html unchanged when heading not found', () => {
  const html = '<h1>Titul</h1><p>Text</p>';
  const result = applyHeadingPageEndFix(html, 'Neexistuje');

  assert.equal(result, html);
});

test('inserts soft break before paragraph excerpt for widow/orphan fix', () => {
  const html = '<h1>Titul</h1><p>První odstavec.</p><p>Druhý odstavec dlouhý text.</p>';
  const result = applyWidowOrphanFix(html, 'Druhý odstavec dlouhý text.');
  assert.match(result, /<p>&nbsp;<\/p>\s*<p>Druhý odstavec dlouhý text\.<\/p>/);
});
