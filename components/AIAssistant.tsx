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
    <div className="fixed inset-y-0 right-0 w-80 bg-white shadow-2xl transform transition-transform duration-300 ease-in-out border-l border-gray-200 z-50 flex flex-col">
      <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-indigo-50 to-white">
        <div className="flex items-center gap-2 text-indigo-700 font-semibold">
          <Sparkles className="w-5 h-5" />
          <span>Gemini Assistant</span>
        </div>
        <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-full text-gray-500">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {/* Quick Actions */}
        <div>
          <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Quick Actions</h3>
          <div className="grid grid-cols-1 gap-2">
            <button 
              onClick={() => onAction(AIActionType.FIX_GRAMMAR)}
              disabled={isLoading}
              className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 hover:bg-indigo-50 hover:border-indigo-200 transition-colors text-left group"
            >
              <div className="bg-blue-100 p-2 rounded-md text-blue-600 group-hover:bg-blue-200 transition-colors">
                <SpellCheck className="w-4 h-4" />
              </div>
              <span className="text-sm font-medium text-gray-700 group-hover:text-indigo-900">Fix Grammar</span>
            </button>

            <button 
              onClick={() => onAction(AIActionType.SUMMARIZE)}
              disabled={isLoading}
              className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 hover:bg-indigo-50 hover:border-indigo-200 transition-colors text-left group"
            >
              <div className="bg-green-100 p-2 rounded-md text-green-600 group-hover:bg-green-200 transition-colors">
                <FileText className="w-4 h-4" />
              </div>
              <span className="text-sm font-medium text-gray-700 group-hover:text-indigo-900">Summarize</span>
            </button>

            <button 
              onClick={() => onAction(AIActionType.REWRITE_PROFESSIONAL)}
              disabled={isLoading}
              className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 hover:bg-indigo-50 hover:border-indigo-200 transition-colors text-left group"
            >
              <div className="bg-purple-100 p-2 rounded-md text-purple-600 group-hover:bg-purple-200 transition-colors">
                <Wand2 className="w-4 h-4" />
              </div>
              <span className="text-sm font-medium text-gray-700 group-hover:text-indigo-900">Make Professional</span>
            </button>

            <button 
              onClick={() => onAction(AIActionType.CZECH_TYPESET)}
              disabled={isLoading}
              className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 hover:bg-indigo-50 hover:border-indigo-200 transition-colors text-left group"
            >
              <div className="bg-amber-100 p-2 rounded-md text-amber-700 group-hover:bg-amber-200 transition-colors">
                <MessageSquare className="w-4 h-4" />
              </div>
              <span className="text-sm font-medium text-gray-700 group-hover:text-indigo-900">Czech Typeset</span>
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
              placeholder="Ask Gemini to write something..."
              className="w-full p-3 pr-10 rounded-lg border border-gray-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-sm min-h-[100px] resize-none"
              disabled={isLoading}
            />
            <button 
              type="submit" 
              disabled={!customPrompt.trim() || isLoading}
              className="absolute bottom-3 right-3 p-1.5 bg-indigo-600 text-white rounded-full hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
            </button>
          </form>
        </div>
      </div>

      <div className="p-4 bg-gray-50 border-t border-gray-200 text-xs text-gray-500">
        Powered by Gemini 3 Flash. AI can make mistakes.
      </div>
    </div>
  );
};
