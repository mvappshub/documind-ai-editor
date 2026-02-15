import { GoogleGenAI } from "@google/genai";
import { GEMINI_MODEL, SYSTEM_INSTRUCTION } from '../constants';

interface EnvLike {
  VITE_GEMINI_API_KEY?: string;
  API_KEY?: string;
}

export const resolveGeminiApiKey = (env: EnvLike = ((import.meta as any).env || {})): string => {
  const viteKey = (env.VITE_GEMINI_API_KEY || '').trim();
  if (viteKey) return viteKey;

  const legacyKey = (env.API_KEY || '').trim();
  if (legacyKey) return legacyKey;

  const processKey = (typeof process !== 'undefined' ? process.env.API_KEY : '') || '';
  return processKey.trim();
};

export const generateAIContent = async (prompt: string, context?: string): Promise<string> => {
  try {
    const apiKey = resolveGeminiApiKey();
    if (!apiKey) {
      throw new Error('Missing API key. Set VITE_GEMINI_API_KEY in .env.local.');
    }
    const ai = new GoogleGenAI({ apiKey });

    const fullPrompt = context 
      ? `${prompt}\n\n---\nContext/Content:\n${context}` 
      : prompt;

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: fullPrompt,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
      }
    });

    return response.text || "No response generated.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    throw new Error("Failed to generate content. Please check your API key and try again.");
  }
};
