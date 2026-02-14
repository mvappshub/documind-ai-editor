import React, { useState } from 'react';
import { Sparkles, X, MessageSquare, Wand2, SpellCheck, FileText, ArrowRight, Loader2 } from 'lucide-react';
import { AIActionType } from '../types';

interface AIAssistantProps {
  isOpen: boolean;
  onClose: () => void;
  onAction: (type: AIActionType, customPrompt?: string) => void;
  isLoading: boolean;
}

export const AIAssistant: React.FC<AIAssistantProps> = ({ isOpen, onClose, onAction, isLoading }) => {
  const [customPrompt, setCustomPrompt] = useState('');

  if (!isOpen) return null;

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (customPrompt.trim()) {
      onAction(AIActionType.CUSTOM, customPrompt);
      setCustomPrompt('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-white rounded-xl shadow-2xl border border-gray-200 flex flex-col max-h-[80vh]">
      <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-emerald-50 to-white">
        <div className="flex items-center gap-2 text-emerald-700 font-semibold">
          <Sparkles className="w-5 h-5" />
          <span>AI Command</span>
        </div>
        <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-full text-gray-500">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {/* Quick Actions */}
        <div>
          <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Quick Actions</h3>
          <div className="grid grid-cols-2 gap-2">
            <button 
              onClick={() => onAction(AIActionType.SMART_TYPESET)}
              disabled={isLoading}
              className="col-span-2 flex items-center gap-3 p-3 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 hover:border-emerald-300 transition-colors text-left group"
            >
              <div className="bg-emerald-200 p-2 rounded-md text-emerald-800 group-hover:bg-emerald-300 transition-colors">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-semibold text-emerald-900">Smart Czech Typeset</span>
                <span className="text-xs text-emerald-800/90">Proaktivní sazba podle významu textu (nadpisy, odstavce, seznamy, tabulky)</span>
              </div>
            </button>

            <button 
              onClick={() => onAction(AIActionType.FIX_GRAMMAR)}
              disabled={isLoading}
              className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 hover:bg-emerald-50 hover:border-emerald-200 transition-colors text-left group"
            >
              <div className="bg-emerald-100 p-2 rounded-md text-emerald-700 group-hover:bg-emerald-200 transition-colors">
                <SpellCheck className="w-4 h-4" />
              </div>
              <span className="text-sm font-medium text-gray-700 group-hover:text-emerald-900">Polish Language</span>
            </button>

            <button 
              onClick={() => onAction(AIActionType.REWRITE_PROFESSIONAL)}
              disabled={isLoading}
              className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 hover:bg-emerald-50 hover:border-emerald-200 transition-colors text-left group"
            >
              <div className="bg-emerald-100 p-2 rounded-md text-emerald-700 group-hover:bg-emerald-200 transition-colors">
                <Wand2 className="w-4 h-4" />
              </div>
              <span className="text-sm font-medium text-gray-700 group-hover:text-emerald-900">Make Professional</span>
            </button>

            <button 
              onClick={() => onAction(AIActionType.SUMMARIZE)}
              disabled={isLoading}
              className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 hover:bg-emerald-50 hover:border-emerald-200 transition-colors text-left group"
            >
              <div className="bg-emerald-100 p-2 rounded-md text-emerald-700 group-hover:bg-emerald-200 transition-colors">
                <FileText className="w-4 h-4" />
              </div>
              <span className="text-sm font-medium text-gray-700 group-hover:text-emerald-900">Condense & Structure</span>
            </button>

            <button 
              onClick={() => onAction(AIActionType.CZECH_TYPESET)}
              disabled={isLoading}
              className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 hover:bg-emerald-50 hover:border-emerald-200 transition-colors text-left group"
            >
              <div className="bg-emerald-100 p-2 rounded-md text-emerald-700 group-hover:bg-emerald-200 transition-colors">
                <MessageSquare className="w-4 h-4" />
              </div>
              <span className="text-sm font-medium text-gray-700 group-hover:text-emerald-900">Strict Czech Rules</span>
            </button>
          </div>
        </div>

        {/* Custom Prompt */}
        <div>
          <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Custom Request</h3>
          <form onSubmit={handleCustomSubmit} className="relative">
            <textarea
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              placeholder="Např. Uprav text podle českých sazebních pravidel, zachovej význam a vytvoř jasné sekce H1/H2..."
              className="w-full p-3 pr-10 rounded-lg border border-gray-200 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 text-sm min-h-[100px] resize-none"
              disabled={isLoading}
            />
            <button 
              type="submit" 
              disabled={!customPrompt.trim() || isLoading}
              className="absolute bottom-3 right-3 p-1.5 bg-emerald-600 text-white rounded-full hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
            </button>
          </form>
        </div>
      </div>

      <div className="p-3 bg-gray-50 border-t border-gray-200 text-xs text-gray-500">
        Shortcut: `Ctrl+K` opens this command panel.
      </div>
      </div>
      <button aria-label="Close AI panel" onClick={onClose} className="fixed inset-0 -z-10"></button>
    </div>
  );
};
