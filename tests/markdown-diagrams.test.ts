import test from 'node:test';
import assert from 'node:assert/strict';
import { markdownToHtml } from '../utils/markdownToHtml';

test('parses mermaid fenced block into diagram placeholder', () => {
  const md = [
    '# Dokument',
    '',
    '```mermaid',
    'graph TD',
    'A-->B',
    '```',
  ].join('\n');

  const html = markdownToHtml(md);
  assert.match(html, /data-diagram-type="mermaid"/);
  assert.match(html, /graph TD/);
});

test('parses generic fenced block as pre code', () => {
  const md = [
    '```txt',
    'hello world',
    '```',
  ].join('\n');

  const html = markdownToHtml(md);
  assert.match(html, /<pre><code>hello world<\/code><\/pre>/);
});
