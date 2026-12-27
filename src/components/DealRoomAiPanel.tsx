import { useEffect, useMemo, useState } from 'react';
import {
  Sparkles,
  ChevronDown,
  ChevronUp,
  Send,
  Loader2,
  RefreshCw,
  AlertCircle,
  X,
  ArrowUpRight,
  Compass,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import {
  REVIEW_STATUS_META,
  getRoomAccent,
  resolveReviewStatus,
  type AiDealRoomBrief,
  type AiQaResponse,
  type DealRoomRecord,
  type IndexedFileRecord,
} from '../types/dealRoom';
import { askDealRoomQuestion, generateDealRoomBrief } from '../lib/aiAssistant';
import { SAMPLE_AI_BRIEF, SAMPLE_ROOM_ID, getSampleAiAnswer } from '../data/sampleDealRoom';
import { FileGlyph } from './FileTypeVisual';

interface DealRoomAiPanelProps {
  room: DealRoomRecord;
  files: IndexedFileRecord[];
  driveToken: string | null;
  isDemoMode: boolean;
  onOpenFile: (file: IndexedFileRecord) => void;
}

const DEFAULT_SUGGESTIONS = [
  'What are the latest deliverables?',
  'Summarize the specs',
  'What is still pending approval?',
];

export function DealRoomAiPanel({
  room,
  files,
  driveToken,
  isDemoMode,
  onOpenFile,
}: DealRoomAiPanelProps) {
  const accent = getRoomAccent(room);
  const isSample = isDemoMode || room.id === SAMPLE_ROOM_ID;
  const nonFolderFiles = useMemo(() => files.filter((f) => !f.isFolder), [files]);

  const fileById = useMemo(() => {
    const map = new Map<string, IndexedFileRecord>();
    for (const f of nonFolderFiles) {
      map.set(f.id, f);
    }
    return map;
  }, [nonFolderFiles]);

  // Cache brief & latest Q&A per room ID during session
  const [briefByRoom, setBriefByRoom] = useState<Record<string, AiDealRoomBrief>>({});
  const [qaByRoom, setQaByRoom] = useState<Record<string, AiQaResponse | null>>({});

  const [expanded, setExpanded] = useState(true);
  const [loadingBrief, setLoadingBrief] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);

  const [questionInput, setQuestionInput] = useState('');
  const [loadingQa, setLoadingQa] = useState(false);
  const [qaError, setQaError] = useState<string | null>(null);

  const activeBrief = briefByRoom[room.id] ?? null;
  const activeQa = qaByRoom[room.id] ?? null;

  useEffect(() => {
    setBriefError(null);
    setQaError(null);
    setQuestionInput('');
  }, [room.id]);

  const handleGenerateBrief = async () => {
    if (nonFolderFiles.length === 0) {
      setBriefError('No indexed files found in this room yet to summarize.');
      return;
    }
    setExpanded(true);
    setBriefError(null);
    setLoadingBrief(true);
    try {
      if (isSample) {
        await new Promise((resolve) => setTimeout(resolve, 450));
        setBriefByRoom((prev) => ({
          ...prev,
          [room.id]: {
            ...SAMPLE_AI_BRIEF,
            generatedAt: new Date().toISOString(),
            analyzedFileCount: nonFolderFiles.length,
          },
        }));
      } else {
        const result = await generateDealRoomBrief({ room, files: nonFolderFiles, driveToken });
        setBriefByRoom((prev) => ({ ...prev, [room.id]: result }));
      }
    } catch (err) {
      setBriefError(
        err instanceof Error ? err.message : 'Unable to generate the AI Deal-Room Brief right now.'
      );
    } finally {
      setLoadingBrief(false);
    }
  };

  const handleAsk = async (rawQuestion: string) => {
    const trimmed = rawQuestion.trim();
    if (trimmed.length < 2) return;
    if (nonFolderFiles.length === 0) {
      setQaError('No indexed files are available in this room to answer questions from.');
      return;
    }
    setQaError(null);
    setQuestionInput(trimmed);
    setLoadingQa(true);
    try {
      if (isSample) {
        await new Promise((resolve) => setTimeout(resolve, 400));
        const result = getSampleAiAnswer(trimmed);
        setQaByRoom((prev) => ({ ...prev, [room.id]: result }));
      } else {
        const result = await askDealRoomQuestion({
          room,
          files: nonFolderFiles,
          question: trimmed,
          driveToken,
        });
        setQaByRoom((prev) => ({ ...prev, [room.id]: result }));
      }
    } catch (err) {
      setQaError(
        err instanceof Error ? err.message : 'Unable to answer that question right now.'
      );
    } finally {
      setLoadingQa(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void handleAsk(questionInput);
  };

  const renderCitationChips = (ids: string[]) => {
    const matched = ids.map((id) => fileById.get(id)).filter((f): f is IndexedFileRecord => Boolean(f));
    if (matched.length === 0) return null;
    return (
      <div className="flex flex-wrap gap-1.5 pt-2">
        {matched.map((file) => (
          <button
            key={file.id}
            type="button"
            onClick={() => onOpenFile(file)}
            className="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded hover:border-slate-400 hover:bg-white hover:text-slate-900 transition-colors max-w-full"
          >
            <FileGlyph file={file} className="w-3 h-3 shrink-0" />
            <span className="truncate max-w-[180px] sm:max-w-[220px]">{file.name}</span>
          </button>
        ))}
      </div>
    );
  };

  const citedQaFiles = activeQa
    ? activeQa.citedFileIds
        .map((id) => fileById.get(id))
        .filter((f): f is IndexedFileRecord => Boolean(f))
    : [];

  const suggestionPrompts =
    activeQa && activeQa.followUpSuggestions.length > 0
      ? activeQa.followUpSuggestions
      : DEFAULT_SUGGESTIONS;

  return (
    <section
      aria-label="AI Deal-Room Brief and Smart Q&A"
      className="bg-white border border-slate-200 rounded-lg overflow-hidden"
    >
      {/* Top Bar: Collapsible AI Deal-Room Brief Header */}
      <div className="px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 bg-slate-50/60 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="flex items-center gap-2.5 text-left min-w-0 flex-1"
        >
          <span
            className={`w-7 h-7 rounded-md inline-flex items-center justify-center shrink-0 ${accent.softBgClass} ${accent.textClass}`}
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h2 className="text-sm font-semibold text-slate-900 whitespace-nowrap">
                AI Deal-Room Brief
              </h2>
              {isSample && (
                <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap">
                  · Sample AI preview
                </span>
              )}
              {activeBrief && !isSample && (
                <span className="text-[11px] text-slate-500 tabular-nums whitespace-nowrap">
                  · {activeBrief.analyzedFileCount} files
                  {activeBrief.analyzedExcerptCount > 0
                    ? ` (${activeBrief.analyzedExcerptCount} excerpts)`
                    : ''}
                </span>
              )}
            </div>
            {!expanded && activeBrief && (
              <p className="text-xs text-slate-500 truncate mt-0.5">{activeBrief.headline}</p>
            )}
          </div>
          <span className="text-slate-400 shrink-0 ml-1">
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </button>

        <button
          type="button"
          onClick={() => void handleGenerateBrief()}
          disabled={loadingBrief || nonFolderFiles.length === 0}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 ${
            activeBrief
              ? 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'
              : `${accent.activeTabClass} hover:opacity-90`
          }`}
        >
          {loadingBrief ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : activeBrief ? (
            <RefreshCw className="w-3.5 h-3.5" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          <span>
            {loadingBrief
              ? 'Analyzing...'
              : activeBrief
              ? 'Regenerate Brief'
              : 'Generate Summary'}
          </span>
        </button>
      </div>

      {/* Collapsible Executive Summary Body */}
      {expanded && (
        <div className="px-4 sm:px-5 py-4 border-b border-slate-200 space-y-4">
          {briefError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>{briefError}</span>
            </div>
          )}

          {loadingBrief ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[1, 2, 3].map((n) => (
                <div key={n} className="space-y-2 p-3.5 rounded-md border border-slate-100 bg-slate-50">
                  <div className="h-3.5 w-28 bg-slate-200 rounded animate-pulse" />
                  <div className="h-3 w-full bg-slate-200/80 rounded animate-pulse" />
                  <div className="h-3 w-4/5 bg-slate-200/80 rounded animate-pulse" />
                </div>
              ))}
            </div>
          ) : activeBrief ? (
            <div className="space-y-4">
              <p className="text-sm font-medium text-slate-900 leading-snug">
                {activeBrief.headline}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  {
                    key: 'scope',
                    bullet: activeBrief.projectScope,
                    icon: Compass,
                    iconClass: 'text-slate-600',
                  },
                  {
                    key: 'ready',
                    bullet: activeBrief.keyDeliverablesReady,
                    icon: CheckCircle2,
                    iconClass: 'text-emerald-700',
                  },
                  {
                    key: 'pending',
                    bullet: activeBrief.pendingItems,
                    icon: Clock,
                    iconClass: 'text-amber-700',
                  },
                ].map(({ key, bullet, icon: Icon, iconClass }) => (
                  <div
                    key={key}
                    className="rounded-md border border-slate-200 bg-white p-3.5 flex flex-col justify-between gap-2"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5">
                        <Icon className={`w-3.5 h-3.5 shrink-0 ${iconClass}`} aria-hidden="true" />
                        <h3 className="text-xs font-semibold text-slate-900">{bullet.heading}</h3>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{bullet.detail}</p>
                    </div>
                    {renderCitationChips(bullet.citedFileIds)}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500 leading-relaxed">
              Generate a crisp 3-bullet executive overview covering{' '}
              <span className="font-medium text-slate-700">Project Scope</span>,{' '}
              <span className="font-medium text-slate-700">Key Deliverables Ready</span>, and{' '}
              <span className="font-medium text-slate-700">Pending Items</span>—complete with
              clickable citations to the matching files in this room.
            </p>
          )}
        </div>
      )}

      {/* Ask This Deal Room Search / Chat Bar */}
      <div className="px-4 sm:px-5 py-4 space-y-3 bg-white">
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Sparkles
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor={`ask-room-${room.id}`} className="sr-only">
              Ask this deal room a question
            </label>
            <input
              id={`ask-room-${room.id}`}
              type="text"
              maxLength={400}
              value={questionInput}
              onChange={(e) => setQuestionInput(e.target.value)}
              placeholder='Ask this deal room… (e.g., "What are the latest deliverables?" or "Summarize the specs")'
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50/70 border border-slate-300 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>
          <button
            type="submit"
            disabled={loadingQa || questionInput.trim().length < 2 || nonFolderFiles.length === 0}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {loadingQa ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}
            <span>{loadingQa ? 'Thinking...' : 'Ask'}</span>
          </button>
        </form>

        {/* Quick Question Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-slate-400 mr-1">Try:</span>
          {suggestionPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={loadingQa}
              onClick={() => void handleAsk(prompt)}
              className="px-2.5 py-1 text-[11px] font-medium text-slate-600 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 hover:text-slate-900 transition-colors disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Q&A Error Banner */}
        {qaError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
            <span>{qaError}</span>
          </div>
        )}

        {/* Active AI Answer + Clickable Matching File Cards */}
        {loadingQa && (
          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-4 space-y-2">
            <div className="h-3 w-1/2 bg-slate-200 rounded animate-pulse" />
            <div className="h-3 w-full bg-slate-200/80 rounded animate-pulse" />
            <div className="h-3 w-5/6 bg-slate-200/80 rounded animate-pulse" />
          </div>
        )}

        {!loadingQa && activeQa && (
          <div className="rounded-md border border-slate-200 bg-slate-50/60 p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1.5 min-w-0">
                <p className="text-xs font-medium text-slate-500">
                  Q: <span className="text-slate-800">{activeQa.question}</span>
                </p>
                <p className="text-sm text-slate-800 leading-relaxed">{activeQa.answer}</p>
              </div>
              <button
                type="button"
                onClick={() => setQaByRoom((prev) => ({ ...prev, [room.id]: null }))}
                aria-label="Clear answer"
                className="p-1 text-slate-400 hover:text-slate-700 rounded transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {citedQaFiles.length > 0 && (
              <div className="pt-2.5 border-t border-slate-200/80 space-y-2">
                <p className="text-[11px] font-medium text-slate-500">Cited files in this room</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {citedQaFiles.map((file) => {
                    const statusMeta = REVIEW_STATUS_META[resolveReviewStatus(file)];
                    return (
                      <button
                        key={file.id}
                        type="button"
                        onClick={() => onOpenFile(file)}
                        className="group flex items-center justify-between gap-2.5 px-3 py-2 text-left bg-white border border-slate-200 rounded-md hover:border-slate-400 transition-colors min-w-0"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileGlyph file={file} className="w-4 h-4 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-slate-900 truncate">
                              {file.name}
                            </p>
                            <p className={`text-[11px] ${statusMeta.textClass}`}>
                              {statusMeta.label}
                            </p>
                          </div>
                        </div>
                        <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-700 shrink-0" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
