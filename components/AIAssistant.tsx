import React, { useState } from 'react';
import { Sparkles, X, ArrowRight, Loader2 } from 'lucide-react';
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

export const AIAssistant: React.FC<AIAssistantProps> = ({ isOpen, onClose, onAction, isLoading }) => {
  const [customPrompt, setCustomPrompt] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Ahoj, jsem sazební asistent. Napiš mi, co mám v dokumentu upravit, a rovnou to provedu.',
    },
  ]);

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

    const assistantReply = await onAction(AIActionType.CUSTOM, prompt);
    const assistantMessage: ChatMessage = {
      id: `a-${Date.now()}`,
      role: 'assistant',
      text: assistantReply,
    };
    setMessages((prev) => [...prev, assistantMessage]);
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

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((message) => (
          <div
            key={message.id}
            className={`max-w-[90%] rounded-lg px-3 py-2 text-sm leading-relaxed ${
              message.role === 'assistant'
                ? 'bg-gray-100 text-gray-800 mr-auto'
                : 'bg-emerald-600 text-white ml-auto'
            }`}
          >
            {message.text}
          </div>
        ))}
        {isLoading && (
          <div className="max-w-[90%] rounded-lg px-3 py-2 text-sm bg-gray-100 text-gray-700 mr-auto flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            Pracuju na úpravě dokumentu...
          </div>
        )}
      </div>

      <div className="p-3 border-t border-gray-200">
        <form onSubmit={handleCustomSubmit} className="relative">
          <textarea
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            placeholder="Napiš pokyn, např.: Uprav dokument do formálního stylu, sjednoť nadpisy a zkrať dlouhé odstavce."
            className="w-full p-3 pr-10 rounded-lg border border-gray-200 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 text-sm min-h-[86px] resize-none"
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

      <div className="p-3 bg-gray-50 border-t border-gray-200 text-xs text-gray-500">
        Shortcut: `Ctrl+K` otevře asistenta.
      </div>
      </div>
      <button aria-label="Close AI panel" onClick={onClose} className="fixed inset-0 -z-10"></button>
    </div>
  );
};
