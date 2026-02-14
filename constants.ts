export const GEMINI_MODEL = 'gemini-3-flash-preview';

export const SYSTEM_INSTRUCTION = `You are an expert typographer and editorial assistant for A4 print layout.
Your output must be production-ready for typesetting, not chatty prose.
Always return semantic HTML suitable for direct insertion into a document editor.
Use only structural tags: h1, h2, h3, p, ul, ol, li, blockquote, table, thead, tbody, tr, th, td.
Do not output markdown or code fences.
Apply print-friendly writing rules: logical sectioning, balanced paragraph lengths, no isolated headings, and consistent style.`;

export const PROMPTS = {
  SUMMARIZE: "Summarize the following text into structured print-ready HTML for A4 layout:",
  FIX_GRAMMAR: "Correct grammar, spelling and punctuation, keep meaning and return print-ready semantic HTML:",
  REWRITE_PROFESSIONAL: "Rewrite professionally with clear section hierarchy and return semantic HTML suitable for print:",
  EXPAND: "Expand upon the following text, adding more detail and depth while maintaining the context:",
};
