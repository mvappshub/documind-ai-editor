import test from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLE_DOCUMENT_PROMPT } from '../components/AIAssistant';

test('sample document prompt requires mermaid diagram and core layout blocks', () => {
  assert.match(SAMPLE_DOCUMENT_PROMPT, /data-diagram-type="mermaid"/i);
  assert.match(SAMPLE_DOCUMENT_PROMPT, /data-diagram-source=/i);
  assert.match(SAMPLE_DOCUMENT_PROMPT, /tabulk/i);
  assert.match(SAMPLE_DOCUMENT_PROMPT, /odrazkov|odrážkov/i);
  assert.match(SAMPLE_DOCUMENT_PROMPT, /cislovan|číslovan/i);
  assert.match(SAMPLE_DOCUMENT_PROMPT, /H1 H2 H3/i);
});
