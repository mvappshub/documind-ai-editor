import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { applyScopedPatch, enforceTypesetRules } from '../utils/typesetEngine';

const setupDom = () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>');
  (globalThis as any).window = dom.window;
  (globalThis as any).document = dom.window.document;
  (globalThis as any).Node = dom.window.Node;
  (globalThis as any).NodeFilter = dom.window.NodeFilter;
  (globalThis as any).HTMLElement = dom.window.HTMLElement;
  (globalThis as any).Text = dom.window.Text;
};

test('applyScopedPatch only replaces keyword-related blocks in edit mode', () => {
  setupDom();

  const before = [
    '<h1>Dokument</h1>',
    '<p>Intro text beze změny.</p>',
    '<p>Tato sekce popisuje export a tisk dokumentu.</p>',
    '<p>Závěr zůstává stejný.</p>',
  ].join('\n');

  const candidate = [
    '<h1>Dokument</h1>',
    '<p>Intro text beze změny.</p>',
    '<p>Aktualizovaná sekce: export do PDF je připravený pro tisk.</p>',
    '<p>Závěr zůstává stejný.</p>',
  ].join('\n');

  const patched = applyScopedPatch(before, candidate, 'Uprav sekci export do PDF');
  assert.match(patched, /Aktualizovaná sekce/);
  assert.match(patched, /Intro text beze změny/);
  assert.match(patched, /Závěr zůstává stejný/);
});

test('enforceTypesetRules repairs heading hierarchy and split long paragraphs', () => {
  setupDom();

  const longText =
    'Toto je velmi dlouhý odstavec určený pro testování pravidel sazby. '.repeat(20) +
    'Musí být rozdělen na více kratších částí, aby byl čitelný.';

  const raw = `<h2>Špatný začátek</h2><h4>Skok v hierarchii</h4><p>${longText}</p>`;
  const refined = enforceTypesetRules(raw, 'Test dokument', 'generate');

  assert.match(refined, /<h1[^>]*>Test dokument<\/h1>/);
  assert.ok(!/<h4>/.test(refined), 'h4 should be normalized to continuous hierarchy');

  const root = document.createElement('div');
  root.innerHTML = refined;
  const paragraphs = root.querySelectorAll('p');
  assert.ok(paragraphs.length >= 2, 'long paragraph should be split into multiple paragraphs');
  assert.ok(root.querySelector('h1')?.classList.contains('layout-keep-with-next'));
});

test('enforceTypesetRules fixes glued words', () => {
  setupDom();
  const raw = '<h1>Nadpis</h1><p>KategoriePovolene tagy jsou důležité.</p>';
  const refined = enforceTypesetRules(raw, 'Nadpis', 'edit');
  assert.match(refined, /Kategorie Povolene/);
});

test('enforceTypesetRules normalizes list paragraphs and pipe tables', () => {
  setupDom();
  const raw = [
    '<h1>Test</h1>',
    '<p>- první bod</p>',
    '<p>- druhý bod</p>',
    '<p>Sloupec A | Sloupec B</p>',
    '<p>1 | 2</p>',
    '<p>3 | 4</p>',
  ].join('');
  const refined = enforceTypesetRules(raw, 'Test', 'edit');

  assert.match(refined, /<ul>/);
  assert.match(refined, /<li>první bod<\/li>/);
  assert.match(refined, /<table>/);
  assert.match(refined, /<th>Sloupec A<\/th>/);
  assert.match(refined, /<td>4<\/td>/);
});

test('enforceTypesetRules applies basic czech micro-typography', () => {
  setupDom();
  const raw = '<h1>Test</h1><p>Rika " ahoj " - test , prosim .</p>';
  const refined = enforceTypesetRules(raw, 'Test', 'edit');
  assert.match(refined, /„ahoj“/);
  assert.match(refined, /test, prosim\./);
  assert.match(refined, / – /);
});
