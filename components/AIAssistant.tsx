import React, { useState } from 'react';
import { Sparkles, X, ArrowRight, Loader2, Wand2, SpellCheck, FileText, LayoutTemplate, ListChecks, Table2, AlignJustify, ScanSearch } from 'lucide-react';
import { AIActionType } from '../types';

interface AIAssistantProps {
  isOpen: boolean;
  onClose: () => void;
  onAction: (type: AIActionType, customPrompt?: string) => Promise<string>;
  isLoading: boolean;
}

interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
}

const quickActions: Array<{
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  type: AIActionType;
  prompt?: string;
}> = [
  {
    label: 'Sjednotit strukturu',
    icon: LayoutTemplate,
    type: AIActionType.CUSTOM,
    prompt: 'Sjednoť hierarchii nadpisů (H1/H2/H3), zachovej obsah a vytvoř konzistentní strukturu sekcí.',
  },
  {
    label: 'Zkrátit odstavce',
    icon: AlignJustify,
    type: AIActionType.CUSTOM,
    prompt: 'Rozděl dlouhé odstavce na kratší, přehledné bloky bez ztráty významu. Drž profesionální sazební rytmus.',
  },
  {
    label: 'Opravit seznamy',
    icon: ListChecks,
    type: AIActionType.CUSTOM,
    prompt: 'Převeď pseudo-seznamy na správné odrážkové nebo číslované seznamy a sjednoť jejich styl.',
  },
  {
    label: 'Tabulky z dat',
    icon: Table2,
    type: AIActionType.CUSTOM,
    prompt: 'Kde jsou tabulková data (pipe/CSV/řádkové přehledy), převeď je na sémantické HTML tabulky.',
  },
  {
    label: 'Hlídač nadpisů',
    icon: ScanSearch,
    type: AIActionType.CUSTOM,
    prompt: 'Uprav tok textu tak, aby nadpisy nekončily osamocené na konci stránky a měly navazující obsah.',
  },
  {
    label: 'Vdovy a sirotci',
    icon: ScanSearch,
    type: AIActionType.CUSTOM,
    prompt: 'Uprav dělení odstavců, aby se minimalizovaly vdovy a sirotci při stránkování A4.',
  },
  {
    label: 'Vyvážit stránku',
    icon: LayoutTemplate,
    type: AIActionType.CUSTOM,
    prompt: 'Optimalizuj rozložení odstavců napříč stránkami pro vyvážený, profesionální vzhled sazby.',
  },
  {
    label: 'Jazyková čistota',
    icon: SpellCheck,
    type: AIActionType.FIX_GRAMMAR,
  },
  {
    label: 'Preflight fix',
    icon: Wand2,
    type: AIActionType.CUSTOM,
    prompt: 'Proveď preflight úpravy: konzistence nadpisů, seznamů, tabulek, odstavců a tiskové čitelnosti pro A4.',
  },
  {
    label: 'Final polish',
    icon: FileText,
    type: AIActionType.CUSTOM,
    prompt: 'Proveď finální profesionální sazební polishing před exportem do PDF/tisku bez zkrácení obsahu.',
  },
];

export const AIAssistant: React.FC<AIAssistantProps> = ({ isOpen, onClose, onAction, isLoading }) => {
  const [customPrompt, setCustomPrompt] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  if (!isOpen) return null;

  const handleQuickAction = async (type: AIActionType, label: string, prompt?: string) => {
    const userMessage: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: `Spusť akci: ${label}`,
    };
    setMessages((prev) => [...prev, userMessage]);

    const assistantReply = await onAction(type, prompt);
    const assistantMessage: ChatMessage = {
      id: `a-${Date.now()}`,
      role: 'assistant',
      text: assistantReply,
    };
    setMessages((prev) => [...prev, assistantMessage]);
  };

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

    const assistantReply = await onAction(AIActionType.CUSTOM, prompt);
    const assistantMessage: ChatMessage = {
      id: `a-${Date.now()}`,
      role: 'assistant',
      text: assistantReply,
    };
    setMessages((prev) => [...prev, assistantMessage]);
  };

  return (
    <aside className="h-full w-full bg-[#0f172a] text-slate-100 border-l border-slate-700/80 flex flex-col shadow-sm">
      <div className="p-4 border-b border-slate-700/80 flex items-center justify-between bg-[#111827]">
        <div className="flex items-center gap-2 text-emerald-400 font-semibold">
          <Sparkles className="w-5 h-5" />
        </div>
        <button onClick={onClose} className="p-1 hover:bg-slate-700 rounded-full text-slate-300">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-4 py-3 border-b border-slate-700/80 bg-[#0b1220]">
        <div className="text-xs uppercase tracking-wide text-slate-400 mb-2">Rychlé akce</div>
        <div className="grid grid-cols-2 gap-2">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.label}
                type="button"
                disabled={isLoading}
                onClick={() => handleQuickAction(action.type, action.label, action.prompt)}
                className="flex items-center gap-2 rounded-md border border-slate-600 bg-slate-800 px-2 py-2 text-xs text-slate-200 hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Icon className="w-3.5 h-3.5 text-emerald-400" />
                <span>{action.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#0f172a]">
        {messages.map((message) => (
          <div
            key={message.id}
            className={`max-w-[90%] rounded-lg px-3 py-2 text-sm leading-relaxed ${
              message.role === 'assistant'
                ? 'bg-slate-800 text-slate-100 mr-auto border border-slate-700'
                : 'bg-emerald-600 text-white ml-auto'
            }`}
          >
            {message.text}
          </div>
        ))}
        {isLoading && (
          <div className="max-w-[90%] rounded-lg px-3 py-2 text-sm bg-slate-800 border border-slate-700 text-slate-200 mr-auto flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            Pracuju na úpravě dokumentu...
          </div>
        )}
      </div>

      <div className="p-3 border-t border-slate-700/80 bg-[#111827]">
        <form onSubmit={handleCustomSubmit} className="relative">
          <textarea
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            placeholder="Napiš pokyn, např.: Uprav dokument do formálního stylu, sjednoť nadpisy a zkrať dlouhé odstavce."
            className="w-full p-3 pr-10 rounded-lg border border-slate-600 bg-slate-900 text-slate-100 placeholder:text-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 text-sm min-h-[86px] resize-none"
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

      <div className="p-3 bg-[#0b1220] border-t border-slate-700/80 text-xs text-slate-400">
        Shortcut: `Ctrl+K` otevře asistenta.
      </div>
    </aside>
  );
};
