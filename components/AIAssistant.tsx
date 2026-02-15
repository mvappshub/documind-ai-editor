import React, { useState } from 'react';
import { X, ArrowRight, Loader2 } from 'lucide-react';
import { AIActionType } from '../types';
import type { BlockDiffItem } from '../utils/proposalDiff';
interface RevisionItem {
  id: string;
  label: string;
  createdAt: number;
}

interface AIAssistantProps {
  isOpen: boolean;
  onClose: () => void;
  onAction: (type: AIActionType, customPrompt?: string) => Promise<string>;
  isLoading: boolean;
  hasPendingChange?: boolean;
  onApplyPending?: () => void;
  onDiscardPending?: () => void;
  pendingDiffBlocks?: BlockDiffItem[];
  acceptedBlockIds?: Set<string>;
  onTogglePendingBlock?: (id: string) => void;
  scopeIndicator?: string | null;
  revisionHistory?: RevisionItem[];
  qualityScore?: number | null;
  qualityIssues?: string[];
}

interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
}

const QUICK_ACTIONS: Array<{ type: AIActionType; label: string; prompt?: string }> = [
  { type: AIActionType.SMART_TYPESET, label: 'Sjednotit sazbu' },
  { type: AIActionType.SUMMARIZE, label: 'Rozdělit odstavce' },
  { type: AIActionType.CZECH_TYPESET, label: 'Tabulky z dat' },
  { type: AIActionType.FIX_GRAMMAR, label: 'Vdovy a sirotci' },
  { type: AIActionType.REWRITE_PROFESSIONAL, label: 'Vyvážit stránku' },
  {
    type: AIActionType.CUSTOM,
    label: 'Test: kompletní sazba',
    prompt:
      'Napiš mi článek s tabulkou, odrážkovým i číslovaným seznamem, běžnými odstavci a všemi druhy nadpisů H1 H2 H3. Téma zvol praktické (např. moderní vzdělávání nebo AI v praxi). Dbej na perfektní sazbu pro A4: jasná hierarchie, rytmus odstavců, konzistentní styl, žádné osamocené nadpisy, logické přechody mezi sekcemi a kvalitní čitelnost při tisku.',
  },
];

export const AIAssistant: React.FC<AIAssistantProps> = ({
  isOpen,
  onClose,
  onAction,
  isLoading,
  hasPendingChange = false,
  onApplyPending,
  onDiscardPending,
  pendingDiffBlocks = [],
  acceptedBlockIds = new Set(),
  onTogglePendingBlock,
  scopeIndicator = null,
  revisionHistory = [],
  qualityScore = null,
  qualityIssues = [],
}) => {
  const [customPrompt, setCustomPrompt] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  if (!isOpen) return null;

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = customPrompt.trim();
    if (!prompt) return;

    const userMessage: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: prompt,
    };
    setMessages((prev) => [...prev, userMessage]);
    setCustomPrompt('');

    let assistantReply = '';
    try {
      assistantReply = await onAction(AIActionType.CUSTOM, prompt);
    } catch (error) {
      assistantReply = `Chyba AI: ${(error as Error).message}`;
    }
    const assistantMessage: ChatMessage = {
      id: `a-${Date.now()}`,
      role: 'assistant',
      text: assistantReply,
    };
    setMessages((prev) => [...prev, assistantMessage]);
  };

  const handleQuickAction = async (type: AIActionType, label: string, prompt?: string) => {
    const userMessage: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: `Spusť akci: ${label}`,
    };
    setMessages((prev) => [...prev, userMessage]);

    let assistantReply = '';
    try {
      assistantReply = await onAction(type, prompt);
    } catch (error) {
      assistantReply = `Chyba AI: ${(error as Error).message}`;
    }
    const assistantMessage: ChatMessage = {
      id: `a-${Date.now()}`,
      role: 'assistant',
      text: assistantReply,
    };
    setMessages((prev) => [...prev, assistantMessage]);
  };

  return (
    <aside className="h-full w-full bg-[#0f172a] text-slate-100 border-l border-slate-700/80 flex flex-col shadow-sm">
      <div className="h-12 px-3 border-b border-slate-700/80 flex items-center justify-between bg-[#111827]">
        <div className="text-sm font-semibold text-emerald-300">AI Assistant</div>
        <button onClick={onClose} className="p-1 hover:bg-slate-700 rounded-full text-slate-300">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3 bg-[#0f172a]">
        <div className="rounded-md border border-slate-700 bg-slate-900/40 p-2">
          <div className="text-[11px] uppercase tracking-wide text-slate-400 mb-2">Rychlé akce</div>
          <div className="grid grid-cols-2 gap-2">
            {QUICK_ACTIONS.map((action) => (
              <button
                key={action.label}
                type="button"
                disabled={isLoading}
                onClick={() => handleQuickAction(action.type, action.label, action.prompt)}
                className="text-left px-2 py-1.5 rounded border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 disabled:opacity-50"
              >
                {action.label}
              </button>
            ))}
          </div>
        </div>

        {revisionHistory.length > 0 && (
          <div className="rounded-md border border-slate-700 bg-slate-900/40 p-2">
            <div className="text-[11px] uppercase tracking-wide text-slate-400 mb-1">AI historie</div>
            <div className="space-y-1">
              {revisionHistory.map((item) => (
                <div key={item.id} className="text-xs text-slate-300">
                  {new Date(item.createdAt).toLocaleTimeString()} - {item.label}
                </div>
              ))}
            </div>
          </div>
        )}
        {messages.map((message) => (
          <div
            key={message.id}
            className={`max-w-[92%] rounded-lg px-3 py-2 text-sm leading-relaxed ${
              message.role === 'assistant'
                ? 'bg-slate-800 text-slate-100 mr-auto border border-slate-700'
                : 'bg-emerald-600 text-white ml-auto'
            }`}
          >
            {message.text}
          </div>
        ))}
        {isLoading && (
          <div className="max-w-[92%] rounded-lg px-3 py-2 text-sm bg-slate-800 border border-slate-700 text-slate-200 mr-auto flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            Pracuju na úpravě dokumentu...
          </div>
        )}
      </div>

      <div className="p-3 border-t border-slate-700/80 bg-[#111827]">
        {hasPendingChange && (
          <div className="mb-3 rounded-md border border-emerald-700/50 bg-emerald-950/40 p-2">
            {scopeIndicator && (
              <div className="text-[11px] text-emerald-300 mb-2">{scopeIndicator}</div>
            )}
            <div className="text-xs text-emerald-300 mb-2">
              Návrh změn ({pendingDiffBlocks.length} bloků)
            </div>
            {qualityScore !== null && (
              <div className="text-[11px] text-emerald-300 mb-2">
                Kvalita sazby: {qualityScore}/100
                {qualityIssues.length > 0 ? ` | issues: ${qualityIssues.join(', ')}` : ''}
              </div>
            )}
            <div className="max-h-36 overflow-y-auto space-y-1 mb-2">
              {pendingDiffBlocks.map((block) => (
                <label key={block.id} className="flex items-start gap-2 text-xs text-slate-200">
                  <input
                    type="checkbox"
                    checked={acceptedBlockIds.has(block.id)}
                    onChange={() => onTogglePendingBlock?.(block.id)}
                    className="mt-0.5"
                  />
                  <span className="leading-relaxed">
                    Blok {block.index + 1}:{' '}
                    {(block.afterText || block.beforeText || '').slice(0, 92)}
                    {(block.afterText || block.beforeText || '').length > 92 ? '...' : ''}
                  </span>
                </label>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onApplyPending}
                className="px-2 py-1 rounded text-xs font-medium bg-emerald-600 text-white hover:bg-emerald-700"
              >
                Aplikovat vybrané
              </button>
              <button
                type="button"
                onClick={onDiscardPending}
                className="px-2 py-1 rounded text-xs font-medium border border-slate-600 text-slate-200 hover:bg-slate-800"
              >
                Zrušit návrh
              </button>
            </div>
          </div>
        )}
        <form onSubmit={handleCustomSubmit} className="relative">
          <textarea
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            placeholder="Napiš pokyn pro sazbu nebo tvorbu textu..."
            className="w-full p-3 pr-10 rounded-lg border border-slate-600 bg-slate-900 text-slate-100 placeholder:text-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 text-sm min-h-[80px] resize-none"
            disabled={isLoading}
          />
          <button
            type="submit"
            disabled={!customPrompt.trim() || isLoading}
            className="absolute bottom-3 right-3 p-1.5 bg-emerald-600 text-white rounded-full hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </aside>
  );
};
