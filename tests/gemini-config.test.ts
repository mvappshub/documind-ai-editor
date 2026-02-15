import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveGeminiApiKey } from '../services/geminiService';

test('prefers VITE_GEMINI_API_KEY over legacy API_KEY', () => {
  const key = resolveGeminiApiKey({ VITE_GEMINI_API_KEY: 'vite-key', API_KEY: 'legacy-key' });
  assert.equal(key, 'vite-key');
});

test('falls back to API_KEY when VITE_GEMINI_API_KEY is missing', () => {
  const key = resolveGeminiApiKey({ API_KEY: 'legacy-key' });
  assert.equal(key, 'legacy-key');
});
