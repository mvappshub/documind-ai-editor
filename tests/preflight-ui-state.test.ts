import test from 'node:test';
import assert from 'node:assert/strict';
import { getWorkflowStatusMeta, shouldShowPreflightPanel } from '../utils/preflightUi';

test('maps workflow status to visible metadata', () => {
  assert.deepEqual(getWorkflowStatusMeta('draft'), {
    value: 'draft',
    label: 'Stav: koncept',
    toneClass: 'text-slate-700 bg-slate-100 border-slate-200',
  });

  assert.deepEqual(getWorkflowStatusMeta('proposal'), {
    value: 'proposal',
    label: 'Stav: navrh pripraven',
    toneClass: 'text-amber-800 bg-amber-100 border-amber-200',
  });

  assert.deepEqual(getWorkflowStatusMeta('applied'), {
    value: 'applied',
    label: 'Stav: zmeny aplikovany',
    toneClass: 'text-emerald-800 bg-emerald-100 border-emerald-200',
  });
});

test('shows preflight panel only when enabled and issues exist', () => {
  assert.equal(shouldShowPreflightPanel(true, 2), true);
  assert.equal(shouldShowPreflightPanel(true, 0), false);
  assert.equal(shouldShowPreflightPanel(false, 3), false);
});
