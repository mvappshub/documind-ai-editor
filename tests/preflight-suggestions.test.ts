import test from 'node:test';
import assert from 'node:assert/strict';
import { suggestionForIssueType } from '../utils/preflightSuggestions';

test('returns actionable suggestion for orphan', () => {
  const suggestion = suggestionForIssueType('orphan');
  assert.match(suggestion, /odstavec/i);
});

test('returns actionable suggestion for heading_at_page_end', () => {
  const suggestion = suggestionForIssueType('heading_at_page_end');
  assert.match(suggestion, /nadpis/i);
  assert.match(suggestion, /dalším|nasledujicim|následujícím/i);
});
