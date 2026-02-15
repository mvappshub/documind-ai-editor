import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { renderMermaidPlaceholders } from '../utils/mermaidRender';

const setupDom = (html: string) => {
  const dom = new JSDOM(`<!doctype html><html><body>${html}</body></html>`);
  (globalThis as any).window = dom.window;
  (globalThis as any).document = dom.window.document;
  return dom.window.document.body;
};

test('renders mermaid placeholder into svg wrapper', async () => {
  const root = setupDom('<p data-diagram-type="mermaid" data-diagram-source="graph TD&#10;A--&gt;B">[Diagram: Mermaid]</p>');

  const fakeMermaid = {
    render: async (id: string, source: string) => ({
      svg: `<svg data-id="${id}"><text>${source}</text></svg>`,
    }),
  };

  const rendered = await renderMermaidPlaceholders(root, fakeMermaid as any);
  assert.equal(rendered, 1);
  assert.match(root.innerHTML, /diagram-mermaid/);
  assert.match(root.innerHTML, /<svg/);
});
