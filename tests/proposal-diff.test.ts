import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { buildBlockDiff, mergeAcceptedBlocks } from '../utils/proposalDiff';

const setupDom = () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>');
  (globalThis as any).window = dom.window;
  (globalThis as any).document = dom.window.document;
  (globalThis as any).Node = dom.window.Node;
};

test('buildBlockDiff marks changed blocks', () => {
  setupDom();
  const before = '<h1>Test</h1><p>Alpha text</p><p>Beta text</p>';
  const after = '<h1>Test</h1><p>Alpha text changed</p><p>Beta text</p>';
  const diff = buildBlockDiff(before, after);
  const changed = diff.filter((item) => item.changed);
  assert.equal(changed.length, 1);
  assert.equal(changed[0].index, 1);
});

test('mergeAcceptedBlocks applies only selected block changes', () => {
  setupDom();
  const before = '<h1>Test</h1><p>Alpha text</p><p>Beta text</p>';
  const after = '<h1>Test</h1><p>Alpha text changed</p><p>Beta text changed</p>';
  const accepted = new Set<string>(['block-1']);
  const merged = mergeAcceptedBlocks(before, after, accepted);
  assert.match(merged, /Alpha text changed/);
  assert.match(merged, /Beta text<\/p>/);
  assert.doesNotMatch(merged, /Beta text changed/);
});
