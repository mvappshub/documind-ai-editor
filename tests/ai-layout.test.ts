import test from 'node:test';
import assert from 'node:assert/strict';
import { aiResponseToEditorHtml } from '../utils/aiLayout';

test('converts plain ai text into deterministic structured html', () => {
  const input = `Životní cyklus knihy\n\nÚvod\nKniha začíná myšlenkou autora.\n\nKroky\n1. Koncepce\n2. Korektura\n3. Sazba`;

  const html = aiResponseToEditorHtml(input, 'Životní cyklus knihy');

  assert.match(html, /<h1>Životní cyklus knihy<\/h1>/);
  assert.match(html, /<h2>Úvod<\/h2>/);
  assert.match(html, /<ol>/);
  assert.doesNotMatch(html, /style=/);
});

test('sanitizes html and strips unsafe tags', () => {
  const input = `<h1>Nadpis</h1><p>Text</p><script>alert(1)</script><div style="color:red">X</div>`;
  const html = aiResponseToEditorHtml(input, 'Nadpis');

  assert.match(html, /<h1>Nadpis<\/h1>/);
  assert.match(html, /<p>Text<\/p>/);
  assert.match(html, /<p>X<\/p>/);
  assert.doesNotMatch(html, /<script/i);
  assert.doesNotMatch(html, /style=/i);
});
