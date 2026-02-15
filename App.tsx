import React, { useEffect, useRef, useState } from 'react';
import { PagedA4Preview } from './components/PagedA4Preview';
import { AIAssistant } from './components/AIAssistant';
import { generateAIContent } from './services/geminiService';
import { markdownToHtml } from './utils/markdownToHtml';
import { aiResponseToEditorHtml } from './utils/aiLayout';
import { applyScopedPatch, enforceTypesetRules } from './utils/typesetEngine';
import { buildBlockDiff, mergeAcceptedBlocks, type BlockDiffItem } from './utils/proposalDiff';
import { classifyIntentMode } from './utils/intentClassifier';
import { assessTypesetQuality, validateAiOutput } from './utils/qualityGate';
import { readDocxFile, readTextFile, saveAsHtml, saveAsTxt, saveLayoutChecksum } from './utils/fileUtils';
import { analyzePreflight, type PreflightIssue, type PreflightOptions } from './utils/preflight';
import { suggestionForIssueType } from './utils/preflightSuggestions';
import { applyHeadingPageEndFix, applyWidowOrphanFix } from './utils/preflightAutoFix';
import { DEFAULT_PAGED_LAYOUT_POLICY } from './types/pagedPolicy';
import { AIActionType } from './types';
import { PROMPTS } from './constants';
import { AlertTriangle, CheckCircle2, Sparkles, Download, FileText, ChevronDown, Ruler, Undo2, Redo2, Palette } from 'lucide-react';

interface AiRevision {
  id: string;
  html: string;
  label: string;
  createdAt: number;
}

interface EditorToolbarCommand {
  id: number;
  command: string;
  value?: string;
}

type AppTheme = 'default' | 'neo-brutalism';

const App: React.FC = () => {
  const [isCaptureMode] = useState<boolean>(
    () => new URLSearchParams(window.location.search).get('capture') === '1'
  );
  const [isMockAiMode] = useState<boolean>(
    () => new URLSearchParams(window.location.search).get('mock_ai') === '1'
  );
  const [content, setContent] = useState<string>('<p></p>');
  const [fileName, setFileName] = useState<string>('Untitled Document');
  const [isAIOpen, setIsAIOpen] = useState<boolean>(false);
  const [aiPanelWidth, setAiPanelWidth] = useState<number>(420);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [showExportMenu, setShowExportMenu] = useState<boolean>(false);
  const [showThemeMenu, setShowThemeMenu] = useState<boolean>(false);
  const [showPreflight, setShowPreflight] = useState<boolean>(false);
  const [appTheme, setAppTheme] = useState<AppTheme>(() => {
    const stored = localStorage.getItem('documind_theme');
    return stored === 'neo-brutalism' ? 'neo-brutalism' : 'default';
  });
  const [pendingAiHtml, setPendingAiHtml] = useState<string | null>(null);
  const [pendingBaseHtml, setPendingBaseHtml] = useState<string | null>(null);
  const [pendingDiffBlocks, setPendingDiffBlocks] = useState<BlockDiffItem[]>([]);
  const [acceptedBlockIds, setAcceptedBlockIds] = useState<Set<string>>(new Set());
  const [proposalScopeIndicator, setProposalScopeIndicator] = useState<string | null>(null);
  const [proposalQualityScore, setProposalQualityScore] = useState<number | null>(null);
  const [proposalQualityIssues, setProposalQualityIssues] = useState<string[]>([]);
  const [workflowStatus, setWorkflowStatus] = useState<'draft' | 'proposal' | 'applied'>('draft');
  const [toolbarCommand, setToolbarCommand] = useState<EditorToolbarCommand | null>(null);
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
  const [undoStack, setUndoStack] = useState<AiRevision[]>([]);
  const [redoStack, setRedoStack] = useState<AiRevision[]>([]);
  const isResizingRef = useRef<boolean>(false);

  useEffect(() => {
    localStorage.setItem('documind_theme', appTheme);
    document.documentElement.setAttribute('data-app-theme', appTheme);
  }, [appTheme]);

  const pushAiRevision = (snapshot: string, label = 'AI edit') => {
    setUndoStack((prev) => {
      const next = [...prev, { id: `${Date.now()}-${prev.length}`, html: snapshot, label, createdAt: Date.now() }];
      if (next.length > 30) return next.slice(next.length - 30);
      return next;
    });
    setRedoStack([]);
  };

  const isDocumentEffectivelyEmpty = (html: string): boolean => {
    const tmp = document.createElement('div');
    tmp.innerHTML = html;
    const text = (tmp.innerText || '').replace(/\s+/g, ' ').trim();
    return text.length < 20;
  };

  const handleUndoAiRevision = () => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const next = [...prev];
      const previous = next.pop() as AiRevision;
      setRedoStack((redoPrev) => [...redoPrev, { id: `${Date.now()}-redo`, html: content, label: 'redo source', createdAt: Date.now() }]);
      setContent(previous.html);
      setWorkflowStatus('draft');
      return next;
    });
  };

  const handleRedoAiRevision = () => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const next = [...prev];
      const redo = next.pop() as AiRevision;
      setUndoStack((undoPrev) => [...undoPrev, { id: `${Date.now()}-undo`, html: content, label: 'undo source', createdAt: Date.now() }]);
      setContent(redo.html);
      setWorkflowStatus('draft');
      return next;
    });
  };

  const handleEditorContentChange = (nextHtml: string) => {
    setContent(nextHtml);
    if (workflowStatus !== 'draft') setWorkflowStatus('draft');
  };

  useEffect(() => {
    const onResize = () => {
      const maxWidth = Math.max(320, Math.min(560, window.innerWidth - 280));
      setAiPanelWidth((prev) => Math.max(320, Math.min(maxWidth, prev)));
    };
    window.addEventListener('resize', onResize);
    onResize();
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const onMouseMove = (event: MouseEvent) => {
      if (!isResizingRef.current) return;
      const maxWidth = Math.max(320, Math.min(560, window.innerWidth - 280));
      const nextWidth = window.innerWidth - event.clientX;
      setAiPanelWidth(Math.max(320, Math.min(maxWidth, nextWidth)));
    };
    const onMouseUp = () => {
      isResizingRef.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, []);

  const startResizePanel = () => {
    isResizingRef.current = true;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  };

  const applyPendingAiChange = () => {
    if (!pendingAiHtml || !pendingBaseHtml) return;
    const nextHtml = mergeAcceptedBlocks(pendingBaseHtml, pendingAiHtml, acceptedBlockIds);
    pushAiRevision(content, 'apply proposal');
    setContent(nextHtml);
    setPendingAiHtml(null);
    setPendingBaseHtml(null);
    setPendingDiffBlocks([]);
    setAcceptedBlockIds(new Set());
    setProposalScopeIndicator(null);
    setProposalQualityScore(null);
    setProposalQualityIssues([]);
    setWorkflowStatus('applied');
  };

  const discardPendingAiChange = () => {
    setPendingAiHtml(null);
    setPendingBaseHtml(null);
    setPendingDiffBlocks([]);
    setAcceptedBlockIds(new Set());
    setProposalScopeIndicator(null);
    setProposalQualityScore(null);
    setProposalQualityIssues([]);
    setWorkflowStatus('draft');
  };

  const togglePendingBlock = (id: string) => {
    setAcceptedBlockIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const issueEditorCommand = (command: string, value?: string) => {
    setToolbarCommand({
      id: Date.now() + Math.floor(Math.random() * 1000),
      command,
      value,
    });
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
        setWorkflowStatus('draft');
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
    const onKeyDown = (event: KeyboardEvent) => {
      if (!pendingAiHtml) return;

      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault();
        applyPendingAiChange();
      }

      if (event.key === 'Escape') {
        event.preventDefault();
        discardPendingAiChange();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pendingAiHtml]);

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
      setWorkflowStatus('draft');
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

  const workflowStatusLabel =
    workflowStatus === 'proposal'
      ? 'Návrh připraven'
      : workflowStatus === 'applied'
        ? 'Aplikováno'
        : 'Draft';

  const createProposalFromHtml = (nextHtml: string, scopeText: string, okMessage: string): string => {
    if (nextHtml.trim() === content.trim()) {
      return 'Bez změny: dokument už odpovídá požadovaným sazbovým pravidlům.';
    }
    const quality = assessTypesetQuality(content, nextHtml, undefined, 'edit');
    const diff = buildBlockDiff(content, nextHtml).filter((item) => item.changed);
    const defaultAccepted = new Set(diff.map((item) => item.id));
    setPendingBaseHtml(content);
    setPendingAiHtml(nextHtml);
    setPendingDiffBlocks(diff);
    setAcceptedBlockIds(defaultAccepted);
    setProposalScopeIndicator(scopeText);
    setProposalQualityScore(quality.score);
    setProposalQualityIssues(quality.issues);
    setWorkflowStatus('proposal');
    return okMessage;
  };

  const applyLocalQuickAction = (type: AIActionType): string => {
    const title = fileName.replace(/\.(docx|doc|txt)$/i, '') || 'Dokument';

    if (type === AIActionType.SMART_TYPESET) {
      const nextHtml = enforceTypesetRules(content, title, 'edit');
      return createProposalFromHtml(
        nextHtml,
        'Lokální sazba: struktura + konzistence (bez AI přepisu obsahu).',
        'Lokální sazební návrh připraven. Potvrď Aplikovat změny nebo Zrušit návrh.'
      );
    }

    if (type === AIActionType.SUMMARIZE) {
      const nextHtml = enforceTypesetRules(content, title, 'edit');
      return createProposalFromHtml(
        nextHtml,
        'Lokální sazba: rozdělení dlouhých odstavců (bez zkracování textu).',
        'Návrh rozdělení odstavců je připraven.'
      );
    }

    if (type === AIActionType.CZECH_TYPESET) {
      const nextHtml = enforceTypesetRules(content, title, 'edit');
      return createProposalFromHtml(
        nextHtml,
        'Lokální sazba: tabulky/seznamy a česká mikrotypografie.',
        'Návrh sazebních úprav tabulek/seznamů je připraven.'
      );
    }

    if (type === AIActionType.FIX_GRAMMAR) {
      const targetIssues = preflightIssues.filter(
        (issue) => issue.type === 'widow' || issue.type === 'orphan' || issue.type === 'heading_at_page_end'
      );
      if (targetIssues.length === 0) {
        return 'Bez změny: žádné widow/orphan/heading-end problémy nejsou detekované.';
      }
      let nextHtml = content;
      targetIssues.forEach((issue) => {
        if (issue.type === 'heading_at_page_end') {
          nextHtml = applyHeadingPageEndFix(nextHtml, issue.excerpt);
        } else {
          nextHtml = applyWidowOrphanFix(nextHtml, issue.excerpt);
        }
      });
      return createProposalFromHtml(
        nextHtml,
        'Lokální sazba: oprava vdov/sirotků a osamocených nadpisů.',
        'Návrh preflight oprav je připraven.'
      );
    }

    if (type === AIActionType.REWRITE_PROFESSIONAL) {
      const nextHtml = enforceTypesetRules(content, title, 'edit');
      return createProposalFromHtml(
        nextHtml,
        'Lokální sazba: vyvážení stránek a návaznosti bloků.',
        'Návrh vyvážení stránky je připraven.'
      );
    }

    return 'Neznámá rychlá akce.';
  };

  const handleAIAction = async (type: AIActionType, customPrompt?: string): Promise<string> => {
    if (type !== AIActionType.CUSTOM) {
      return applyLocalQuickAction(type);
    }

    setIsLoading(true);
    let prompt = '';
    
    switch (type) {
      case AIActionType.CUSTOM:
        const intentMode = classifyIntentMode(customPrompt, { isDocumentEmpty: isDocumentEffectivelyEmpty(content) });
        prompt = `${PROMPTS.CHAT_ASSISTANT}
REŽIM: ${
          intentMode === 'generate' ? 'GENERATE_FROM_SCRATCH' : 'EDIT_EXISTING'
        }
Pokyn uživatele:
${customPrompt || ''}`;
        break;
    }

    // Provide both semantic HTML and plain text context for better AI restructuring.
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = content;
    const plainTextContext = tempDiv.innerText;
    const aiContext = `SOURCE_HTML:\n${content}\n\nSOURCE_TEXT_EXCERPT:\n${plainTextContext.slice(0, 8000)}`;

    try {
      const result = isMockAiMode
        ? (() => {
            if (type === AIActionType.CUSTOM) {
              const root = document.createElement('div');
              root.innerHTML = content || '<p></p>';
              const firstParagraph = root.querySelector('p');
              if (firstParagraph) {
                firstParagraph.textContent = `${(firstParagraph.textContent || '').trim()} ${customPrompt || ''}`.trim();
              } else {
                const p = document.createElement('p');
                p.textContent = customPrompt || 'Mock AI update';
                root.appendChild(p);
              }
              return root.innerHTML;
            }
            return content;
          })()
        : await generateAIContent(prompt, aiContext);

      const isGenerateMode = type === AIActionType.CUSTOM &&
        classifyIntentMode(customPrompt, { isDocumentEmpty: isDocumentEffectivelyEmpty(content) }) === 'generate';

      if (type === AIActionType.CUSTOM) {
        const rawHtml = aiResponseToEditorHtml(
          result,
          fileName.replace(/\.(docx|doc|txt)$/i, '') || 'Dokument'
        );
        const refinedHtml = enforceTypesetRules(
          rawHtml,
          fileName.replace(/\.(docx|doc|txt)$/i, '') || 'Dokument',
          isGenerateMode ? 'generate' : 'edit'
        );
        const nextHtml = isGenerateMode ? refinedHtml : applyScopedPatch(content, refinedHtml, customPrompt);
        const quality = assessTypesetQuality(
          content,
          nextHtml,
          customPrompt,
          isGenerateMode ? 'generate' : 'edit'
        );
        const validationError = validateAiOutput(
          content,
          nextHtml,
          customPrompt,
          isGenerateMode ? 'generate' : 'edit'
        );
        if (validationError) {
          return `${validationError} Upřesni prosím zadání.`;
        }
        const diff = buildBlockDiff(content, nextHtml).filter((item) => item.changed);
        const defaultAccepted = new Set(diff.map((item) => item.id));
        setPendingBaseHtml(content);
        setPendingAiHtml(nextHtml);
        setPendingDiffBlocks(diff);
        setAcceptedBlockIds(defaultAccepted);
        setProposalScopeIndicator(isGenerateMode ? 'Režim: generování od nuly.' : 'Režim editace: AI mění jen relevantní bloky dle zadání.');
        setProposalQualityScore(quality.score);
        setProposalQualityIssues(quality.issues);
        setWorkflowStatus('proposal');
        return 'Mám připravený návrh změn. Potvrď Aplikovat změny nebo Zrušit návrh.';
      }

      const nextHtml = enforceTypesetRules(
        aiResponseToEditorHtml(result, fileName.replace(/\.(docx|doc|txt)$/i, '') || 'Dokument'),
        fileName.replace(/\.(docx|doc|txt)$/i, '') || 'Dokument',
        'edit'
      );
      const validationError = validateAiOutput(content, nextHtml, undefined, 'edit');
      if (validationError) {
        return validationError;
      }
      const quality = assessTypesetQuality(content, nextHtml, undefined, 'edit');
      const diff = buildBlockDiff(content, nextHtml).filter((item) => item.changed);
      const defaultAccepted = new Set(diff.map((item) => item.id));
      setPendingBaseHtml(content);
      setPendingAiHtml(nextHtml);
      setPendingDiffBlocks(diff);
      setAcceptedBlockIds(defaultAccepted);
      setProposalScopeIndicator('Režim editace: AI mění jen relevantní bloky dle zadání.');
      setProposalQualityScore(quality.score);
      setProposalQualityIssues(quality.issues);
      setWorkflowStatus('proposal');
      return 'Mám připravený návrh změn. Potvrď Aplikovat změny nebo Zrušit návrh.';

    } catch (error) {
      alert("AI Error: " + (error as Error).message);
      return 'Nastala chyba při generování. Zkus to prosím znovu.';
    } finally {
      setIsLoading(false);
    }
  };

  const handleApplyHeadingFix = (issue: PreflightIssue) => {
    if (issue.type === 'heading_at_page_end') {
      setContent((prev) => applyHeadingPageEndFix(prev, issue.excerpt));
      return;
    }
    if (issue.type === 'widow' || issue.type === 'orphan') {
      setContent((prev) => applyWidowOrphanFix(prev, issue.excerpt));
    }
  };

  const normalizeExcerpt = (value: string): string =>
    (value || '').replace(/\s+/g, ' ').trim().slice(0, 48).toLowerCase();

  const jumpToIssueBlock = (issue: PreflightIssue) => {
    const needle = normalizeExcerpt(issue.excerpt);
    if (!needle) return;
    const blocks = Array.from(document.querySelectorAll('.layout-block')) as HTMLElement[];
    const target = blocks.find((block) => normalizeExcerpt(block.innerText || block.textContent || '').includes(needle));
    if (!target) return;
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    target.classList.add('ring-2', 'ring-emerald-400');
    window.setTimeout(() => {
      target.classList.remove('ring-2', 'ring-emerald-400');
    }, 1200);
  };

  return (
    <div className={`app-shell min-h-screen flex flex-col bg-gray-100 ${appTheme === 'neo-brutalism' ? 'theme-neo' : ''}`}>
      {/* Top Header */}
      {!isCaptureMode && (
        <header className="no-print app-header flex items-center justify-between sticky top-0 z-20 print:hidden">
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
          
          <div className="relative">
            <button
              onClick={() => setShowExportMenu(!showExportMenu)}
              className="header-btn border border-gray-300"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Soubor</span>
              <ChevronDown className="w-3 h-3" />
            </button>

            {showExportMenu && (
              <div className="absolute left-0 mt-2 w-52 bg-white rounded-xl border border-gray-200 py-1 z-30 shadow-[var(--shadow-lg)]">
                <button
                  onClick={() => { handlePrint(); setShowExportMenu(false); }}
                  className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                >
                  Tisknout
                </button>
                <button
                  onClick={() => { fileInputRef.current?.click(); setShowExportMenu(false); }}
                  className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                >
                  Importovat soubor
                </button>
                <div className="my-1 border-t border-gray-100"></div>
                <button
                  onClick={() => { saveAsHtml(content, fileName); setShowExportMenu(false); }}
                  className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                >
                  Export: Word Doc (.doc)
                </button>
                <button
                  onClick={() => { saveAsTxt(content, fileName); setShowExportMenu(false); }}
                  className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                >
                  Export: Plain Text (.txt)
                </button>
                <button
                  onClick={async () => {
                    await saveLayoutChecksum(content, fileName);
                    setShowExportMenu(false);
                  }}
                  className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                >
                  Export: PDF Checksum (.sha256.txt)
                </button>
              </div>
            )}
          </div>

          <button
            onClick={handleUndoAiRevision}
            disabled={undoStack.length === 0}
            className="header-btn border border-gray-300 disabled:opacity-40 disabled:cursor-not-allowed"
            title="Vrátit poslední AI úpravu"
          >
            <Undo2 className="w-4 h-4" />
            <span className="hidden sm:inline">Zpět</span>
          </button>

          <button
            onClick={handleRedoAiRevision}
            disabled={redoStack.length === 0}
            className="header-btn border border-gray-300 disabled:opacity-40 disabled:cursor-not-allowed"
            title="Vrátit zpět undo AI úpravu"
          >
            <Redo2 className="w-4 h-4" />
            <span className="hidden sm:inline">Redo</span>
          </button>

          <div className="h-6 w-px bg-gray-300 mx-1 hidden lg:block"></div>

          <div className="hidden xl:flex items-center gap-1 overflow-x-auto max-w-[520px]">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => issueEditorCommand('formatBlock', 'p')}
              className="toolbar-btn px-2 py-1 text-xs rounded-md border border-gray-300 bg-white shrink-0"
            >
              Odstavec
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => issueEditorCommand('formatBlock', 'h1')}
              className="toolbar-btn px-2 py-1 text-xs rounded-md border border-gray-300 bg-white shrink-0"
            >
              H1
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => issueEditorCommand('formatBlock', 'h2')}
              className="toolbar-btn px-2 py-1 text-xs rounded-md border border-gray-300 bg-white shrink-0"
            >
              H2
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => issueEditorCommand('formatBlock', 'h3')}
              className="toolbar-btn px-2 py-1 text-xs rounded-md border border-gray-300 bg-white shrink-0"
            >
              H3
            </button>
            <span className="mx-1 h-5 w-px bg-gray-300 shrink-0" />
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => issueEditorCommand('bold')}
              className="toolbar-btn px-2 py-1 text-xs rounded-md border border-gray-300 bg-white font-semibold shrink-0"
            >
              B
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => issueEditorCommand('italic')}
              className="toolbar-btn px-2 py-1 text-xs rounded-md border border-gray-300 bg-white italic shrink-0"
            >
              I
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => issueEditorCommand('underline')}
              className="toolbar-btn px-2 py-1 text-xs rounded-md border border-gray-300 bg-white underline shrink-0"
            >
              U
            </button>
            <span className="mx-1 h-5 w-px bg-gray-300 shrink-0" />
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => issueEditorCommand('insertUnorderedList')}
              className="toolbar-btn px-2 py-1 text-xs rounded-md border border-gray-300 bg-white shrink-0"
            >
              Odrážky
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => issueEditorCommand('insertOrderedList')}
              className="toolbar-btn px-2 py-1 text-xs rounded-md border border-gray-300 bg-white shrink-0"
            >
              Číslování
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => issueEditorCommand('removeFormat')}
              className="toolbar-btn px-2 py-1 text-xs rounded-md border border-gray-300 bg-white shrink-0"
            >
              Vyčistit
            </button>
          </div>

          <div className="h-6 w-px bg-gray-300 mx-1 hidden sm:block"></div>

          <span className={`hidden lg:inline-flex items-center rounded-full border px-2 py-1 text-[11px] font-medium ${
            workflowStatus === 'applied'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : workflowStatus === 'proposal'
                ? 'border-amber-200 bg-amber-50 text-amber-700'
                : 'border-gray-300 bg-white text-gray-600'
          }`}>
            {workflowStatusLabel}
          </span>

          <button 
            onClick={() => setIsAIOpen(!isAIOpen)}
            className={`header-btn ${
              isAIOpen 
                ? 'header-btn-primary' 
                : 'border border-gray-300'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span className="hidden sm:inline">AI Tools</span>
          </button>

          <div className="relative">
            <button
              onClick={() => setShowThemeMenu((prev) => !prev)}
              className="header-btn border border-gray-300"
              title="Nastavení designu"
            >
              <Palette className="w-4 h-4" />
              <span className="hidden sm:inline">Design</span>
              <ChevronDown className="w-3 h-3" />
            </button>
            {showThemeMenu && (
              <div className="absolute right-0 mt-2 w-52 bg-white rounded-xl border border-gray-200 py-1 z-30 shadow-[var(--shadow-lg)]">
                <button
                  onClick={() => { setAppTheme('default'); setShowThemeMenu(false); }}
                  className={`block w-full text-left px-4 py-2 text-sm hover:bg-gray-100 ${
                    appTheme === 'default' ? 'text-emerald-700 font-semibold' : 'text-gray-700'
                  }`}
                >
                  Default
                </button>
                <button
                  onClick={() => { setAppTheme('neo-brutalism'); setShowThemeMenu(false); }}
                  className={`block w-full text-left px-4 py-2 text-sm hover:bg-gray-100 ${
                    appTheme === 'neo-brutalism' ? 'text-emerald-700 font-semibold' : 'text-gray-700'
                  }`}
                >
                  Neo-brutalism
                </button>
              </div>
            )}
          </div>

          <button
            onClick={() => setShowPreflight((prev) => !prev)}
            className={`no-print header-btn border ${
              preflightIssues.length
                ? 'bg-amber-50 text-amber-700 border-amber-200'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
            }`}
            title="Toggle preflight checks"
          >
            <Ruler className="w-4 h-4" />
            <span className="hidden sm:inline">Preflight</span>
            {preflightIssues.length > 0 && (
              <span className="text-xs px-1.5 py-0.5 rounded bg-white/70 border border-current/20">
                {preflightIssues.length}
              </span>
            )}
          </button>

        </div>
        </header>
      )}

      {/* Main Workspace */}
      <main className="flex-1 relative flex overflow-hidden min-h-0">
        
        {/* Editor Area */}
        <div
          className="print-area flex-1 overflow-y-auto transition-all duration-300 print:mr-0"
          style={{ marginRight: isAIOpen ? `${aiPanelWidth}px` : 0 }}
        >
          <PagedA4Preview
            html={content}
            title={fileName.replace(/\.(docx|doc|txt)$/i, '')}
            policy={DEFAULT_PAGED_LAYOUT_POLICY}
            editable={!isLoading}
            onChangeHtml={handleEditorContentChange}
            toolbarCommand={toolbarCommand}
          />
        </div>

        {/* AI Command Panel */}
        <div
          className={`ai-panel-shell no-print print:hidden fixed right-0 top-[52px] bottom-0 z-30 ${
            isCaptureMode || !isAIOpen ? 'hidden' : ''
          }`}
          style={{ width: `${aiPanelWidth}px` }}
        >
          <button
            type="button"
            aria-label="Resize panel"
            onMouseDown={startResizePanel}
            className="absolute left-0 top-0 bottom-0 w-1 cursor-col-resize bg-transparent hover:bg-emerald-200/40"
          />
          <AIAssistant 
            isOpen={isAIOpen} 
            onClose={() => setIsAIOpen(false)} 
            onAction={handleAIAction}
            isLoading={isLoading}
            hasPendingChange={Boolean(pendingAiHtml)}
            onApplyPending={applyPendingAiChange}
            onDiscardPending={discardPendingAiChange}
            pendingDiffBlocks={pendingDiffBlocks}
            acceptedBlockIds={acceptedBlockIds}
            onTogglePendingBlock={togglePendingBlock}
            scopeIndicator={proposalScopeIndicator}
            revisionHistory={undoStack.slice(-8).reverse()}
            qualityScore={proposalQualityScore}
            qualityIssues={proposalQualityIssues}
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
                  {(issue.type === 'heading_at_page_end' || issue.type === 'widow' || issue.type === 'orphan') && (
                    <button
                      onClick={() => handleApplyHeadingFix(issue)}
                      className="mt-2 text-xs px-2 py-1 rounded border border-amber-300 bg-white text-amber-800 hover:bg-amber-100"
                    >
                      Apply safe fix
                    </button>
                  )}
                  <button
                    onClick={() => jumpToIssueBlock(issue)}
                    className="mt-2 ml-2 text-xs px-2 py-1 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                  >
                    Jump to block
                  </button>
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
