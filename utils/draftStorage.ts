export interface DraftPayload {
  fileName: string;
  content: string;
  savedAt: number;
  schemaVersion: 1;
}

const DRAFT_STORAGE_KEY = 'documind_draft_v1';

export const saveDraft = (draft: { fileName: string; content: string }): DraftPayload | null => {
  if (typeof localStorage === 'undefined') return null;
  const payload: DraftPayload = {
    fileName: draft.fileName,
    content: draft.content,
    savedAt: Date.now(),
    schemaVersion: 1,
  };
  try {
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
    return payload;
  } catch {
    return null;
  }
};

export const loadDraft = (): DraftPayload | null => {
  if (typeof localStorage === 'undefined') return null;
  const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<DraftPayload>;
    if (parsed?.schemaVersion !== 1) return null;
    if (typeof parsed.fileName !== 'string') return null;
    if (typeof parsed.content !== 'string') return null;
    if (typeof parsed.savedAt !== 'number') return null;
    return parsed as DraftPayload;
  } catch {
    return null;
  }
};

export const clearDraft = (): void => {
  if (typeof localStorage === 'undefined') return;
  localStorage.removeItem(DRAFT_STORAGE_KEY);
};
