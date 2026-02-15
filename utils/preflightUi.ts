export type WorkflowStatus = 'draft' | 'proposal' | 'applied';

interface WorkflowStatusMeta {
  value: WorkflowStatus;
  label: string;
  toneClass: string;
}

const WORKFLOW_STATUS_META: Record<WorkflowStatus, WorkflowStatusMeta> = {
  draft: {
    value: 'draft',
    label: 'Stav: koncept',
    toneClass: 'text-slate-700 bg-slate-100 border-slate-200',
  },
  proposal: {
    value: 'proposal',
    label: 'Stav: navrh pripraven',
    toneClass: 'text-amber-800 bg-amber-100 border-amber-200',
  },
  applied: {
    value: 'applied',
    label: 'Stav: zmeny aplikovany',
    toneClass: 'text-emerald-800 bg-emerald-100 border-emerald-200',
  },
};

export const getWorkflowStatusMeta = (status: WorkflowStatus): WorkflowStatusMeta =>
  WORKFLOW_STATUS_META[status];

export const shouldShowPreflightPanel = (enabled: boolean, issueCount: number): boolean =>
  enabled && issueCount > 0;
