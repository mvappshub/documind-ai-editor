import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync('index.css', 'utf8');

test('print css enforces border-box sizing for a4 sheet parts', () => {
  assert.match(
    css,
    /\.a4-sheet,\s*\.a4-sheet-header,\s*\.a4-sheet-footer,\s*\.a4-sheet-body\s*\{[^}]*box-sizing:\s*border-box/i
  );
});

test('print css neutralizes neo theme page decorations', () => {
  assert.match(css, /@media print[\s\S]*\.theme-neo\s*\{[\s\S]*background:\s*#fff\s*!important/i);
  assert.match(css, /@media print[\s\S]*\.theme-neo \.a4-sheet\s*\{[\s\S]*border:\s*0\s*!important/i);
});

test('print css pins sheet height to exact A4', () => {
  assert.match(css, /@media print[\s\S]*\.a4-sheet\s*\{[\s\S]*height:\s*297mm\s*!important/i);
});
