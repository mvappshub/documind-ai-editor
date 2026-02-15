import { fromDiagramDataAttribute } from './markdownDiagrams';

interface MermaidLike {
  render: (id: string, source: string) => Promise<{ svg: string }>;
}

const nextId = (): string =>
  `mermaid-${Date.now()}-${Math.floor(Math.random() * 100000)}`;

export const renderMermaidPlaceholders = async (
  root: ParentNode,
  mermaid: MermaidLike
): Promise<number> => {
  const nodes = Array.from(root.querySelectorAll('[data-diagram-type="mermaid"]')) as HTMLElement[];
  let rendered = 0;

  for (const node of nodes) {
    if (node.dataset.diagramRendered === '1') continue;
    const sourceAttr = node.getAttribute('data-diagram-source') || '';
    const source = fromDiagramDataAttribute(sourceAttr);
    if (!source.trim()) continue;

    try {
      const { svg } = await mermaid.render(nextId(), source);
      node.innerHTML = `<div class="diagram-mermaid">${svg}</div>`;
      node.dataset.diagramRendered = '1';
      rendered += 1;
    } catch {
      node.innerHTML = `<pre class="diagram-mermaid-error">${source}</pre>`;
      node.dataset.diagramRendered = 'error';
    }
  }

  return rendered;
};
