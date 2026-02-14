export enum AIActionType {
  SMART_TYPESET = 'SMART_TYPESET',
  SUMMARIZE = 'SUMMARIZE',
  FIX_GRAMMAR = 'FIX_GRAMMAR',
  REWRITE_PROFESSIONAL = 'REWRITE_PROFESSIONAL',
  CZECH_TYPESET = 'CZECH_TYPESET',
  EXPAND = 'EXPAND',
  CUSTOM = 'CUSTOM'
}

export interface AIResponse {
  text: string;
  error?: string;
}

export interface EditorState {
  content: string;
  isDirty: boolean;
  fileName: string;
}
