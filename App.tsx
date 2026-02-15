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
import { clearDraft, loadDraft, saveDraft, type DraftPayload } from './utils/draftStorage';
import { getWorkflowStatusMeta, shouldShowPreflightPanel, type WorkflowStatus } from './utils/preflightUi';
import { DEFAULT_PAGED_LAYOUT_POLICY } from './types/pagedPolicy';
import { AIActionType } from './types';
import { PROMPTS } from './constants';
import { Sparkles, FileText, ChevronDown, Undo2, Redo2, Palette } from 'lucide-react';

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
  const [workflowStatus, setWorkflowStatus] = useState<WorkflowStatus>('draft');
  const [toolbarCommand, setToolbarCommand] = useState<EditorToolbarCommand | null>(null);
  const [preflightIssues, setPreflightIssues] = useState<PreflightIssue[]>([]);
  const [lastAutoSavedAt, setLastAutoSavedAt] = useState<number | null>(null);
  const [recoveryDraft, setRecoveryDraft] = useState<DraftPayload | null>(null);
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

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hasFixture = Boolean(params.get('fixture'));
    if (hasFixture || isCaptureMode) return;
    const draft = loadDraft();
    if (!draft || !draft.content.trim()) return;
    setRecoveryDraft(draft);
    setLastAutoSavedAt(draft.savedAt);
  }, [isCaptureMode]);

  useEffect(() => {
    if (isCaptureMode || recoveryDraft) return;
    const timeout = window.setTimeout(() => {
      const saved = saveDraft({ fileName, content });
      if (saved) setLastAutoSavedAt(saved.savedAt);
    }, 700);
    return () => window.clearTimeout(timeout);
  }, [content, fileName, isCaptureMode, recoveryDraft]);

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
      // preflight panel removed from UI in this mode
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

  const restoreRecoveryDraft = () => {
    if (!recoveryDraft) return;
    setContent(recoveryDraft.content || '<p></p>');
    setFileName(recoveryDraft.fileName || 'Untitled Document');
    setWorkflowStatus('draft');
    setLastAutoSavedAt(recoveryDraft.savedAt);
    setRecoveryDraft(null);
  };

  const dismissRecoveryDraft = () => {
    clearDraft();
    setRecoveryDraft(null);
  };

  const autoSaveLabel = (): string => {
    if (!lastAutoSavedAt) return 'Auto-save inactive';
    const diffSeconds = Math.max(0, Math.floor((Date.now() - lastAutoSavedAt) / 1000));
    if (diffSeconds < 5) return 'Auto-saved just now';
    if (diffSeconds < 60) return `Auto-saved ${diffSeconds}s ago`;
    const diffMinutes = Math.floor(diffSeconds / 60);
    if (diffMinutes < 60) return `Auto-saved ${diffMinutes}m ago`;
    return `Auto-saved ${new Date(lastAutoSavedAt).toLocaleTimeString()}`;
  };

  const showPreflight = !isCaptureMode;
  const workflowMeta = getWorkflowStatusMeta(workflowStatus);
  const preflightVisible = shouldShowPreflightPanel(showPreflight, preflightIssues.length);

  return (
    <div className={`app-shell min-h-screen flex flex-col bg-gray-100 ${appTheme === 'neo-brutalism' ? 'theme-neo' : ''}`}>
      {/* Top Header */}
      {!isCaptureMode && (
        <header className="no-print app-header flex items-center justify-between sticky top-0 z-20 print:hidden">
        <div className="flex items-center gap-3">
          <div className="relative">
            <button
              onClick={() => setShowExportMenu(!showExportMenu)}
              className="w-8 h-8 bg-black rounded-md flex items-center justify-center text-white"
              title="Soubor"
            >
              <FileText className="w-4 h-4" />
            </button>
            {showExportMenu && (
              <div className="absolute left-0 mt-2 w-52 bg-white rounded-xl border border-gray-200 py-1 z-30 shadow-[var(--shadow-lg)]">
                <div className="px-4 py-2 text-[11px] uppercase tracking-wide text-gray-500">Soubor</div>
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
          <div>
            <input 
              type="text" 
              value={fileName.replace(/\.(docx|doc|txt)$/i, '')}
              onChange={(e) => setFileName(e.target.value)}
              className="font-semibold text-gray-800 focus:outline-none focus:border-b-2 focus:border-emerald-500 bg-transparent"
            />
            <div className="flex items-center gap-2">
              <p className="text-xs text-gray-500">{autoSaveLabel()}</p>
              <span
                data-testid="workflow-status"
                data-workflow={workflowMeta.value}
                className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${workflowMeta.toneClass}`}
              >
                {workflowMeta.label}
              </span>
            </div>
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

        </div>
        </header>
      )}

      {!isCaptureMode && recoveryDraft && (
        <div className="no-print border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900 print:hidden">
          <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3">
            <p>Nalezen ulozeny koncept z predchozi relace. Chcete ho obnovit?</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={restoreRecoveryDraft}
                className="rounded bg-emerald-600 px-2 py-1 text-xs font-medium text-white hover:bg-emerald-700"
              >
                Obnovit
              </button>
              <button
                type="button"
                onClick={dismissRecoveryDraft}
                className="rounded border border-amber-300 bg-white px-2 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100"
              >
                Zahodit
              </button>
            </div>
          </div>
        </div>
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

      {preflightVisible && (
        <aside className="no-print fixed left-4 bottom-4 z-20 w-[360px] max-h-[48vh] overflow-auto rounded-xl border border-gray-200 bg-white p-3 shadow-lg print:hidden">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">Preflight</h2>
            <span className="rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-600">
              {preflightIssues.length}
            </span>
          </div>
          <div className="space-y-2">
            {preflightIssues.map((issue) => (
              <div key={issue.id} className="rounded-lg border border-amber-200 bg-amber-50 p-2">
                <div className="mb-1 flex items-center justify-between text-xs text-amber-900">
                  <span className="font-semibold">{issue.type}</span>
                  <span>Strana {issue.page}</span>
                </div>
                <p className="text-sm text-amber-900">{issue.message}</p>
                <p className="mt-1 text-xs text-amber-800">"{issue.excerpt}"</p>
                <p className="mt-1 text-xs text-gray-700">{suggestionForIssueType(issue.type)}</p>
                <div className="mt-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => jumpToIssueBlock(issue)}
                    className="rounded border border-gray-300 bg-white px-2 py-1 text-xs text-gray-700 hover:bg-gray-100"
                  >
                    Najit v dokumentu
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyHeadingFix(issue)}
                    className="rounded bg-emerald-600 px-2 py-1 text-xs text-white hover:bg-emerald-700"
                  >
                    Opravit
                  </button>
                </div>
              </div>
            ))}
          </div>
        </aside>
      )}
    </div>
  );
};

export default App;
