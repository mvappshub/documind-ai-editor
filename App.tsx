import React, { useEffect, useRef, useState } from 'react';
import { PagedA4Preview } from './components/PagedA4Preview';
import { AIAssistant } from './components/AIAssistant';
import { generateAIContent } from './services/geminiService';
import { markdownToHtml } from './utils/markdownToHtml';
import { aiResponseToEditorHtml } from './utils/aiLayout';
import { readDocxFile, readTextFile, saveAsHtml, saveAsTxt } from './utils/fileUtils';
import { analyzePreflight, type PreflightIssue, type PreflightOptions } from './utils/preflight';
import { suggestionForIssueType } from './utils/preflightSuggestions';
import { applyHeadingPageEndFix } from './utils/preflightAutoFix';
import { DEFAULT_PAGED_LAYOUT_POLICY } from './types/pagedPolicy';
import { AIActionType } from './types';
import { PROMPTS } from './constants';
import { AlertTriangle, CheckCircle2, FileUp, Sparkles, Download, FileText, ChevronDown, Printer, Ruler, Undo2 } from 'lucide-react';

const App: React.FC = () => {
  const [isCaptureMode] = useState<boolean>(
    () => new URLSearchParams(window.location.search).get('capture') === '1'
  );
  const [content, setContent] = useState<string>('<h1>Welcome to DocuMind</h1><p>Start typing or upload a .docx file to begin...</p>');
  const [fileName, setFileName] = useState<string>('Untitled Document');
  const [isAIOpen, setIsAIOpen] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [showExportMenu, setShowExportMenu] = useState<boolean>(false);
  const [showPreflight, setShowPreflight] = useState<boolean>(false);
  const [preflightIssues, setPreflightIssues] = useState<PreflightIssue[]>([]);
  const [preflightOptions, setPreflightOptions] = useState<Required<Pick<
    PreflightOptions,
    'enableWidow' | 'enableOrphan' | 'enableHeadingAtPageEnd' | 'minLinesPerFragment' | 'minLinesAfterHeading'
  >>>({
    enableWidow: true,
    enableOrphan: true,
    enableHeadingAtPageEnd: true,
    minLinesPerFragment: 2,
    minLinesAfterHeading: 2,
  });
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const aiHistoryRef = useRef<string[]>([]);
  const [aiRevisionCount, setAiRevisionCount] = useState<number>(0);

  const htmlToPlainText = (html: string): string => {
    const tmp = document.createElement('div');
    tmp.innerHTML = html;
    return (tmp.innerText || '').replace(/\s+/g, ' ').trim();
  };

  const userAllowsCondense = (request?: string): boolean =>
    /(shr(n|ň)|zkr(a|á)t|zestru(c|č)ni|sum(ar|m)|condense|summary|tl;dr|abstrakt|krat(s|š)í)/i.test(
      request || ''
    );

  const hasRiskyShrink = (beforeHtml: string, afterHtml: string, request?: string): boolean => {
    if (userAllowsCondense(request)) return false;
    const beforeLen = htmlToPlainText(beforeHtml).length;
    const afterLen = htmlToPlainText(afterHtml).length;
    if (beforeLen < 700) return false;
    return afterLen / Math.max(beforeLen, 1) < 0.72;
  };

  const pushAiRevision = (snapshot: string) => {
    aiHistoryRef.current.push(snapshot);
    if (aiHistoryRef.current.length > 30) aiHistoryRef.current.shift();
    setAiRevisionCount(aiHistoryRef.current.length);
  };

  const handleUndoAiRevision = () => {
    const previous = aiHistoryRef.current.pop();
    if (!previous) return;
    setContent(previous);
    setAiRevisionCount(aiHistoryRef.current.length);
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fixture = params.get('fixture');
    const captureMode = params.get('capture') === '1';

    if (captureMode) {
      setIsAIOpen(false);
      setShowPreflight(false);
    }

    if (!fixture) return;

    const loadFixture = async () => {
      try {
        const response = await fetch(`/golden-docs/${fixture}.md`);
        if (!response.ok) return;
        const md = await response.text();
        setContent(markdownToHtml(md));
        setFileName(fixture.replaceAll('-', ' ').replace(/\b\w/g, (c) => c.toUpperCase()));
      } catch {
        // Silent fallback for normal interactive usage.
      }
    };

    loadFixture();
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setIsAIOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const editorEl = document.querySelector('.a4-sheet-body') as HTMLElement | null;
      if (!editorEl) {
        setPreflightIssues([]);
        return;
      }
      setPreflightIssues(analyzePreflight(editorEl, preflightOptions));
    }, 180);

    return () => window.clearTimeout(timeout);
  }, [content, preflightOptions]);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsLoading(true);
    try {
      const lowerName = file.name.toLowerCase();
      let html = '';

      if (lowerName.endsWith('.md') || lowerName.endsWith('.markdown') || lowerName.endsWith('.txt')) {
        const rawText = await readTextFile(file);
        html = lowerName.endsWith('.txt')
          ? markdownToHtml(rawText.replace(/\r\n/g, '\n'))
          : markdownToHtml(rawText);
      } else {
        html = await readDocxFile(file);
      }

      setContent(html || '<p></p>');
      setFileName(file.name);
    } catch (error) {
      console.error("Error reading file:", error);
      alert("Failed to read the file.");
    } finally {
      setIsLoading(false);
      // Reset input
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleAIAction = async (type: AIActionType, customPrompt?: string): Promise<string> => {
    setIsLoading(true);
    let prompt = '';
    
    switch (type) {
      case AIActionType.SMART_TYPESET:
        prompt = PROMPTS.SMART_TYPESET;
        break;
      case AIActionType.FIX_GRAMMAR:
        prompt = PROMPTS.FIX_GRAMMAR;
        break;
      case AIActionType.SUMMARIZE:
        prompt = PROMPTS.SUMMARIZE;
        break;
      case AIActionType.REWRITE_PROFESSIONAL:
        prompt = PROMPTS.REWRITE_PROFESSIONAL;
        break;
      case AIActionType.CZECH_TYPESET:
        prompt = `Uprav text pro českou sazbu na A4.
Dodržuj pravidla: jasná hierarchie nadpisů, odstavce 3-6 vět, konzistentní seznamy,
žádné osamocené nadpisy na konci stránky, logické členění kapitol.
Vrať pouze čisté sémantické HTML bez inline stylů.
Použij jen: h1, h2, h3, p, ul, ol, li, blockquote, table, thead, tbody, tr, th, td.`;
        break;
      case AIActionType.CUSTOM:
        prompt = `${PROMPTS.CHAT_ASSISTANT}
User request: ${customPrompt || ''}`;
        break;
    }

    // Provide both semantic HTML and plain text context for better AI restructuring.
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = content;
    const plainTextContext = tempDiv.innerText;
    const aiContext = `SOURCE_HTML:\n${content}\n\nSOURCE_TEXT_EXCERPT:\n${plainTextContext.slice(0, 8000)}`;

    try {
      const result = await generateAIContent(prompt, aiContext);

      if (type === AIActionType.CUSTOM) {
        try {
          const parsed = JSON.parse(result) as { reply?: string; updatedHtml?: string };
          const safeReply = (parsed.reply || 'Hotovo, dokument jsem upravil.').trim();
          const nextHtml = aiResponseToEditorHtml(
            parsed.updatedHtml || content,
            fileName.replace(/\.(docx|doc|txt)$/i, '') || 'Dokument'
          );
          if (hasRiskyShrink(content, nextHtml, customPrompt)) {
            return 'Změnu jsem neaplikoval, protože by nečekaně zkrátila dokument. Napiš přesněji rozsah úpravy, nebo výslovně požádej o zkrácení.';
          }
          pushAiRevision(content);
          setContent(nextHtml);
          return safeReply;
        } catch {
          const fallbackHtml = aiResponseToEditorHtml(
            result,
            fileName.replace(/\.(docx|doc|txt)$/i, '') || 'Dokument'
          );
          if (hasRiskyShrink(content, fallbackHtml, customPrompt)) {
            return 'Model vrátil příliš zkrácený výstup, proto jsem ho neaplikoval. Zkus požadavek upřesnit.';
          }
          pushAiRevision(content);
          setContent(fallbackHtml);
          return 'Upravil jsem dokument. Pokud chceš jiný styl sazby, napiš přesně jak.';
        }
      }

      const nextHtml = aiResponseToEditorHtml(result, fileName.replace(/\.(docx|doc|txt)$/i, '') || 'Dokument');
      if (hasRiskyShrink(content, nextHtml)) {
        return 'Změnu jsem neaplikoval, protože by nečekaně zkrátila dokument.';
      }
      pushAiRevision(content);
      setContent(nextHtml);
      return 'Hotovo.';

    } catch (error) {
      alert("AI Error: " + (error as Error).message);
      return 'Nastala chyba při generování. Zkus to prosím znovu.';
    } finally {
      setIsLoading(false);
    }
  };

  const handleApplyHeadingFix = (issue: PreflightIssue) => {
    if (issue.type !== 'heading_at_page_end') return;
    setContent((prev) => applyHeadingPageEndFix(prev, issue.excerpt));
  };

  return (
    <div className="min-h-screen flex flex-col bg-gray-100">
      {/* Top Header */}
      {!isCaptureMode && (
        <header className="no-print bg-white border-b border-gray-200 h-16 px-4 flex items-center justify-between sticky top-0 z-20 shadow-sm print:hidden">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-emerald-600 rounded-lg flex items-center justify-center text-white">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <input 
              type="text" 
              value={fileName.replace(/\.(docx|doc|txt)$/i, '')}
              onChange={(e) => setFileName(e.target.value)}
              className="font-semibold text-gray-800 focus:outline-none focus:border-b-2 focus:border-emerald-500 bg-transparent"
            />
            <p className="text-xs text-gray-500">Auto-saved locally</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Hidden File Input */}
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileUpload} 
            accept=".docx,.md,.markdown,.txt" 
            className="hidden" 
          />
          
          <button 
            onClick={handlePrint}
            className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition-colors"
            title="Print Document"
          >
            <Printer className="w-4 h-4" />
            <span className="hidden sm:inline">Print</span>
          </button>

          <button 
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition-colors"
          >
            <FileUp className="w-4 h-4" />
            <span className="hidden sm:inline">Import</span>
          </button>

          <button
            onClick={handleUndoAiRevision}
            disabled={aiRevisionCount === 0}
            className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            title="Vrátit poslední AI úpravu"
          >
            <Undo2 className="w-4 h-4" />
            <span className="hidden sm:inline">Zpět</span>
          </button>

          <div className="relative">
            <button 
              onClick={() => setShowExportMenu(!showExportMenu)}
              className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Export</span>
              <ChevronDown className="w-3 h-3" />
            </button>
            
            {showExportMenu && (
              <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg border border-gray-200 py-1 z-30">
                <button 
                  onClick={() => { saveAsHtml(content, fileName); setShowExportMenu(false); }}
                  className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                >
                  Word Doc (.doc)
                </button>
                <button 
                  onClick={() => { saveAsTxt(content, fileName); setShowExportMenu(false); }}
                  className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                >
                  Plain Text (.txt)
                </button>
              </div>
            )}
          </div>

          <div className="h-6 w-px bg-gray-300 mx-2 hidden sm:block"></div>

          <button 
            onClick={() => setIsAIOpen(!isAIOpen)}
            className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors ${
              isAIOpen 
                ? 'bg-emerald-100 text-emerald-700 border border-emerald-200' 
                : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span className="hidden sm:inline">AI Tools</span>
          </button>

          <button
            onClick={() => setShowPreflight((prev) => !prev)}
            className={`no-print flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-md border transition-colors ${
              preflightIssues.length
                ? 'bg-amber-50 text-amber-700 border-amber-200'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
            }`}
            title="Toggle preflight checks"
          >
            <Ruler className="w-4 h-4" />
            <span className="hidden sm:inline">Preflight {preflightIssues.length}</span>
            <span className="text-xs px-1.5 py-0.5 rounded bg-white/70 border border-current/20">
              {preflightIssues.length}
            </span>
          </button>

        </div>
        </header>
      )}

      {/* Main Workspace */}
      <main className="flex-1 relative flex overflow-hidden">
        
        {/* Editor Area */}
        <div className="print-area flex-1 overflow-y-auto transition-all duration-300 print:mr-0">
          <PagedA4Preview
            html={content}
            title={fileName.replace(/\.(docx|doc|txt)$/i, '')}
            policy={DEFAULT_PAGED_LAYOUT_POLICY}
            editable={!isLoading}
            onChangeHtml={setContent}
          />
        </div>

        {/* AI Command Panel */}
        <div className={`no-print print:hidden h-full shrink-0 ${isCaptureMode ? 'hidden' : ''}`}>
          <AIAssistant 
            isOpen={isAIOpen} 
            onClose={() => setIsAIOpen(false)} 
            onAction={handleAIAction}
            isLoading={isLoading}
          />
        </div>
      </main>

      {showPreflight && preflightIssues.length > 0 && (
        <aside className="no-print fixed left-4 bottom-4 z-40 w-[360px] max-h-[50vh] overflow-hidden rounded-xl border border-gray-200 bg-white shadow-2xl">
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-gray-50">
            <div className="flex items-center gap-2 text-sm font-semibold text-gray-800">
              <Ruler className="w-4 h-4 text-indigo-600" />
              Sazební Preflight
            </div>
            <div className="text-xs text-gray-500">A4 / 25mm</div>
          </div>

          <div className="px-4 py-3 border-b border-gray-100 bg-white space-y-2">
            <div className="flex flex-wrap gap-2 text-xs">
              <label className="flex items-center gap-1 text-gray-700">
                <input
                  type="checkbox"
                  checked={preflightOptions.enableOrphan}
                  onChange={(e) => setPreflightOptions((prev) => ({ ...prev, enableOrphan: e.target.checked }))}
                />
                orphan
              </label>
              <label className="flex items-center gap-1 text-gray-700">
                <input
                  type="checkbox"
                  checked={preflightOptions.enableWidow}
                  onChange={(e) => setPreflightOptions((prev) => ({ ...prev, enableWidow: e.target.checked }))}
                />
                widow
              </label>
              <label className="flex items-center gap-1 text-gray-700">
                <input
                  type="checkbox"
                  checked={preflightOptions.enableHeadingAtPageEnd}
                  onChange={(e) => setPreflightOptions((prev) => ({ ...prev, enableHeadingAtPageEnd: e.target.checked }))}
                />
                heading-end
              </label>
            </div>

            <div className="flex items-center gap-3 text-xs text-gray-700">
              <label className="flex items-center gap-1">
                min lines
                <input
                  type="number"
                  min={1}
                  max={4}
                  value={preflightOptions.minLinesPerFragment}
                  onChange={(e) => setPreflightOptions((prev) => ({
                    ...prev,
                    minLinesPerFragment: Math.max(1, Math.min(4, Number(e.target.value) || 1)),
                  }))}
                  className="w-12 px-1 py-0.5 border border-gray-300 rounded"
                />
              </label>

              <label className="flex items-center gap-1">
                heading buffer
                <input
                  type="number"
                  min={1}
                  max={4}
                  value={preflightOptions.minLinesAfterHeading}
                  onChange={(e) => setPreflightOptions((prev) => ({
                    ...prev,
                    minLinesAfterHeading: Math.max(1, Math.min(4, Number(e.target.value) || 1)),
                  }))}
                  className="w-12 px-1 py-0.5 border border-gray-300 rounded"
                />
              </label>
            </div>
          </div>

          <div className="max-h-[40vh] overflow-y-auto p-3 space-y-2">
            {preflightIssues.length === 0 ? (
              <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                <span>Bez nalezených sazebních varování v aktuálním rozložení.</span>
              </div>
            ) : (
              preflightIssues.map((issue) => (
                <div key={issue.id} className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <div className="flex items-center gap-2 text-sm font-medium text-amber-900">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Strana {issue.page}</span>
                    <span className="text-xs px-1.5 py-0.5 rounded bg-white/80 border border-amber-300">
                      {issue.type.replaceAll('_', ' ')}
                    </span>
                    <span className={`text-xs px-1.5 py-0.5 rounded border ${
                      issue.severity === 'high'
                        ? 'bg-rose-100 text-rose-800 border-rose-300'
                        : issue.severity === 'medium'
                          ? 'bg-amber-100 text-amber-800 border-amber-300'
                          : 'bg-slate-100 text-slate-700 border-slate-300'
                    }`}>
                      {issue.severity}
                    </span>
                    <span className="text-xs px-1.5 py-0.5 rounded bg-white/80 border border-amber-300">
                      conf: {issue.confidence}
                    </span>
                  </div>
                  <p className="text-sm text-amber-900 mt-1">{issue.message}</p>
                  <p className="text-xs text-amber-900/80 mt-1">
                    Fix suggestion: {suggestionForIssueType(issue.type)}
                  </p>
                  {issue.type === 'heading_at_page_end' && (
                    <button
                      onClick={() => handleApplyHeadingFix(issue)}
                      className="mt-2 text-xs px-2 py-1 rounded border border-amber-300 bg-white text-amber-800 hover:bg-amber-100"
                    >
                      Apply safe fix
                    </button>
                  )}
                  {issue.excerpt && (
                    <p className="text-xs text-amber-800/90 mt-1 italic">"{issue.excerpt}"</p>
                  )}
                </div>
              ))
            )}
          </div>
        </aside>
      )}
    </div>
  );
};

export default App;
