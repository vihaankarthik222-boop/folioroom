import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Copy,
  Check,
  Play,
  Pause,
  Pin,
  Loader2,
  CheckCircle2,
  Clock,
  FileEdit,
  StickyNote,
  Folder,
} from 'lucide-react';
import {
  CATEGORY_META,
  REVIEW_STATUS_META,
  copyLinkToClipboard,
  formatBytes,
  formatMimeLabel,
  formatRelativeDate,
  getRoomAccent,
  getRoomDisplayName,
  resolveReviewStatus,
  sanitizeHttpsUrl,
  type DealRoomRecord,
  type FilePreviewResponse,
  type IndexedFileRecord,
} from '../types/dealRoom';
import { fetchDriveFilePreview } from '../lib/driveSync';
import { SAMPLE_PREVIEWS, SAMPLE_ROOM_ID } from '../data/sampleDealRoom';
import { FileGlyph } from './FileTypeVisual';

interface PresentRoomModalProps {
  open: boolean;
  room: DealRoomRecord | null;
  files: IndexedFileRecord[];
  driveToken: string | null;
  isDemoMode: boolean;
  onClose: () => void;
  onCopied: (label: string) => void;
}

const STATUS_PRIORITY = {
  approved: 0,
  in_review: 1,
  draft: 2,
};

export function PresentRoomModal({
  open,
  room,
  files,
  driveToken,
  isDemoMode,
  onClose,
  onCopied,
}: PresentRoomModalProps) {
  const orderedFiles = useMemo(() => {
    return files
      .filter((f) => !f.isFolder)
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        const sa = STATUS_PRIORITY[resolveReviewStatus(a)];
        const sb = STATUS_PRIORITY[resolveReviewStatus(b)];
        if (sa !== sb) return sa - sb;
        return a.name.localeCompare(b.name);
      });
  }, [files]);

  // Slide 0 = Cover, 1..N = Deliverables, N+1 = Sign-Off Summary
  const totalSlides = orderedFiles.length + 2;

  const [slideIndex, setSlideIndex] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [previewCache, setPreviewCache] = useState<Record<string, FilePreviewResponse | null>>({});
  const [loadingPreviewId, setLoadingPreviewId] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (open) {
      setSlideIndex(0);
      setAutoPlay(false);
      setCopiedId(null);
    }
  }, [open, room?.id]);

  const goNext = useCallback(() => {
    setSlideIndex((prev) => (prev + 1 < totalSlides ? prev + 1 : 0));
  }, [totalSlides]);

  const goPrev = useCallback(() => {
    setSlideIndex((prev) => (prev > 0 ? prev - 1 : totalSlides - 1));
  }, [totalSlides]);

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, goNext, goPrev]);

  // Optional auto-advance slideshow
  useEffect(() => {
    if (!open || !autoPlay) return;
    const timer = window.setInterval(() => {
      goNext();
    }, 6000);
    return () => window.clearInterval(timer);
  }, [open, autoPlay, goNext]);

  const currentFile =
    slideIndex >= 1 && slideIndex <= orderedFiles.length
      ? orderedFiles[slideIndex - 1]
      : null;

  const isSample = isDemoMode || room?.id === SAMPLE_ROOM_ID;

  // Lazily load preview for active file slide
  useEffect(() => {
    if (!open || !currentFile) return;
    const fileId = currentFile.id;
    if (fileId in previewCache) return;

    if (isSample) {
      setPreviewCache((prev) => ({
        ...prev,
        [fileId]: SAMPLE_PREVIEWS[fileId] ?? null,
      }));
      return;
    }

    if (!driveToken) {
      setPreviewCache((prev) => ({ ...prev, [fileId]: null }));
      return;
    }

    let cancelled = false;
    setLoadingPreviewId(fileId);
    fetchDriveFilePreview(driveToken, fileId)
      .then((res) => {
        if (!cancelled) {
          setPreviewCache((prev) => ({ ...prev, [fileId]: res }));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPreviewCache((prev) => ({ ...prev, [fileId]: null }));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingPreviewId(null);
      });

    return () => {
      cancelled = true;
    };
  }, [open, currentFile, previewCache, isSample, driveToken]);

  const stats = useMemo(() => {
    let approved = 0;
    let inReview = 0;
    let draft = 0;
    for (const f of orderedFiles) {
      const s = resolveReviewStatus(f);
      if (s === 'approved') approved++;
      else if (s === 'in_review') inReview++;
      else draft++;
    }
    const pct = orderedFiles.length > 0 ? Math.round((approved / orderedFiles.length) * 100) : 0;
    return { approved, inReview, draft, pct };
  }, [orderedFiles]);

  if (!open || !room) return null;

  const accent = getRoomAccent(room);
  const displayName = getRoomDisplayName(room);
  const safeLogo =
    room.logoUrl && !brokenImages[`logo_${room.id}`] ? sanitizeHttpsUrl(room.logoUrl, 500) : '';

  const handleCopyFileLink = async (file: IndexedFileRecord) => {
    const safeUrl = sanitizeHttpsUrl(file.webViewLink, 600);
    if (!safeUrl) return;
    const ok = await copyLinkToClipboard(safeUrl);
    if (ok) {
      setCopiedId(file.id);
      onCopied(file.name);
      window.setTimeout(() => setCopiedId(null), 1800);
    }
  };

  const getPresenterNote = (): string => {
    if (slideIndex === 0) {
      return `Open the walkthrough by highlighting ${stats.approved} approved deliverables (${stats.pct}% complete) and confirming the goal for today's review.`;
    }
    if (slideIndex === totalSlides - 1) {
      return stats.inReview > 0
        ? `Wrap up by walking through the ${stats.inReview} item${stats.inReview === 1 ? '' : 's'} awaiting review and capturing clear sign-off dates.`
        : 'All items are ready—confirm final handoff steps and thank stakeholders for the quick turnaround.';
    }
    if (!currentFile) return '';
    const status = resolveReviewStatus(currentFile);
    if (status === 'approved') {
      return `This ${CATEGORY_META[currentFile.category].shortLabel.toLowerCase()} is approved and locked. Briefly confirm no last-minute edits are needed.`;
    }
    if (status === 'in_review') {
      return `Pause here to gather feedback on "${currentFile.name}" from ${currentFile.ownerDisplayName || 'the team'} so we can move it to Approved.`;
    }
    return `Preview this draft early to align on direction before investing time in final polish.`;
  };

  const activePreview = currentFile ? previewCache[currentFile.id] : null;
  const activeSafeUrl = currentFile ? sanitizeHttpsUrl(currentFile.webViewLink, 600) : '';
  const activeImageUrl =
    currentFile && !brokenImages[currentFile.id]
      ? sanitizeHttpsUrl(
          activePreview?.kind === 'image' ? activePreview.thumbnailLink : currentFile.thumbnailLink,
          1000
        ) ||
        (isSample && activePreview?.kind === 'image' && activePreview.thumbnailLink?.startsWith('/')
          ? activePreview.thumbnailLink
          : '')
      : '';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950 text-white flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label={`Presenting ${displayName}`}
    >
      {/* Top Presentation Chrome */}
      <header className="h-14 px-4 sm:px-6 border-b border-white/10 flex items-center justify-between gap-3 shrink-0 bg-slate-950/90">
        <div className="flex items-center gap-3 min-w-0">
          {safeLogo ? (
            <img
              src={safeLogo}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setBrokenImages((prev) => ({ ...prev, [`logo_${room.id}`]: true }))}
              className="w-6 h-6 rounded bg-white p-0.5 object-contain shrink-0"
            />
          ) : (
            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${accent.swatchClass}`} />
          )}
          <span className="text-sm font-medium text-white truncate">{displayName}</span>
          <span className="hidden sm:inline text-xs text-slate-400 font-mono tabular-nums whitespace-nowrap">
            {slideIndex + 1} / {totalSlides}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setAutoPlay((prev) => !prev)}
            aria-pressed={autoPlay}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
              autoPlay
                ? 'bg-white text-slate-950 border-white'
                : 'bg-white/5 text-slate-200 border-white/15 hover:bg-white/10'
            }`}
          >
            {autoPlay ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{autoPlay ? 'Pause' : 'Autoplay'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowNotes((prev) => !prev)}
            aria-pressed={showNotes}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
              showNotes
                ? 'bg-white text-slate-950 border-white'
                : 'bg-white/5 text-slate-200 border-white/15 hover:bg-white/10'
            }`}
          >
            <StickyNote className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Notes</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Exit presentation"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-slate-200 bg-white/10 hover:bg-white/20 rounded-md transition-colors whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Exit</span>
          </button>
        </div>
      </header>

      {/* Main Stage */}
      <main className="flex-1 min-h-0 flex items-center justify-center p-4 sm:p-8 overflow-y-auto relative">
        {/* Left/Right floating arrows on desktop */}
        <button
          type="button"
          onClick={goPrev}
          aria-label="Previous slide"
          className="hidden md:inline-flex items-center justify-center w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors absolute left-5 top-1/2 -translate-y-1/2"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={goNext}
          aria-label="Next slide"
          className="hidden md:inline-flex items-center justify-center w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors absolute right-5 top-1/2 -translate-y-1/2"
        >
          <ChevronRight className="w-5 h-5" />
        </button>

        {/* Slide Content Card (16:10 executive frame) */}
        <div className="w-full max-w-4xl bg-white text-slate-900 rounded-xl shadow-2xl overflow-hidden border border-white/10 flex flex-col">
          {/* Thin branded top rule */}
          <div className={`h-1.5 w-full ${accent.accentBarClass}`} />

          {slideIndex === 0 ? (
            /* COVER SLIDE */
            <div className="p-7 sm:p-14 flex flex-col justify-between min-h-[380px] sm:min-h-[460px] gap-10">
              <div className="flex items-center gap-3">
                {safeLogo ? (
                  <img
                    src={safeLogo}
                    alt={`${room.clientName || displayName} logo`}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-lg object-contain border border-slate-200 p-1.5 bg-white"
                  />
                ) : (
                  <div
                    className={`w-11 h-11 rounded-lg flex items-center justify-center ${accent.softBgClass} ${accent.textClass}`}
                  >
                    <Folder className="w-5 h-5" />
                  </div>
                )}
                <div>
                  <p className={`text-xs font-semibold tracking-wide uppercase ${accent.textClass}`}>
                    {room.clientName || 'Client Deal Room'}
                  </p>
                  <p className="text-xs text-slate-500">Executive Walkthrough Deck</p>
                </div>
              </div>

              <div className="space-y-4 max-w-2xl">
                <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-slate-900 leading-[1.1] [text-wrap:balance]">
                  {displayName}
                </h1>
                {room.description && (
                  <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
                    {room.description}
                  </p>
                )}
              </div>

              <div className="pt-6 border-t border-slate-200 flex flex-wrap items-center justify-between gap-6">
                <div className="flex flex-wrap items-center gap-6 sm:gap-10">
                  <div>
                    <p className="text-xs text-slate-500">Deliverables</p>
                    <p className="text-2xl font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                      {orderedFiles.length}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Approved</p>
                    <p className="text-2xl font-mono font-semibold text-emerald-700 tabular-nums mt-0.5">
                      {stats.pct}%
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">In Review</p>
                    <p className="text-2xl font-mono font-semibold text-amber-700 tabular-nums mt-0.5">
                      {stats.inReview}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={goNext}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-md transition-opacity hover:opacity-90 ${accent.activeTabClass}`}
                >
                  Start Walkthrough
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : slideIndex === totalSlides - 1 ? (
            /* SIGN-OFF SUMMARY SLIDE */
            <div className="p-7 sm:p-12 flex flex-col justify-between min-h-[380px] sm:min-h-[460px] gap-8">
              <div className="space-y-2">
                <p className={`text-xs font-semibold uppercase tracking-wide ${accent.textClass}`}>
                  Sign-Off &amp; Next Steps
                </p>
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
                  Deal Room Readiness Snapshot
                </h2>
                <p className="text-sm text-slate-600">
                  Jump straight to any deliverable below to review or share directly.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  {
                    label: 'Approved',
                    count: stats.approved,
                    icon: CheckCircle2,
                    items: orderedFiles.filter((f) => resolveReviewStatus(f) === 'approved'),
                    tone: 'bg-emerald-50 border-emerald-200 text-emerald-900',
                    iconTone: 'text-emerald-700',
                  },
                  {
                    label: 'In Review',
                    count: stats.inReview,
                    icon: Clock,
                    items: orderedFiles.filter((f) => resolveReviewStatus(f) === 'in_review'),
                    tone: 'bg-amber-50 border-amber-200 text-amber-900',
                    iconTone: 'text-amber-700',
                  },
                  {
                    label: 'Draft',
                    count: stats.draft,
                    icon: FileEdit,
                    items: orderedFiles.filter((f) => resolveReviewStatus(f) === 'draft'),
                    tone: 'bg-slate-50 border-slate-200 text-slate-900',
                    iconTone: 'text-slate-600',
                  },
                ].map(({ label, count, icon: Icon, items, tone, iconTone }) => (
                  <div key={label} className={`rounded-lg border p-4 space-y-3 ${tone}`}>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                        <Icon className={`w-4 h-4 ${iconTone}`} />
                        {label}
                      </span>
                      <span className="text-lg font-mono font-semibold tabular-nums">{count}</span>
                    </div>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                      {items.length === 0 ? (
                        <p className="text-xs opacity-60">None</p>
                      ) : (
                        items.map((item) => {
                          const targetIdx = orderedFiles.findIndex((f) => f.id === item.id) + 1;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => setSlideIndex(targetIdx)}
                              className="w-full text-left text-xs font-medium bg-white/80 hover:bg-white rounded px-2.5 py-1.5 truncate border border-black/5 transition-colors"
                            >
                              {item.name}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-slate-500">
                  {displayName} · {stats.pct}% complete
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors"
                >
                  Back to Deal Room
                </button>
              </div>
            </div>
          ) : currentFile ? (
            /* DELIVERABLE SHOWCASE SLIDE */
            (() => {
              const cat = CATEGORY_META[currentFile.category];
              const status = REVIEW_STATUS_META[resolveReviewStatus(currentFile)];
              const isLoading = loadingPreviewId === currentFile.id;
              return (
                <div className="p-6 sm:p-10 flex flex-col justify-between min-h-[380px] sm:min-h-[460px] gap-6">
                  {/* Slide Header */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-2 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className={`px-2 py-0.5 rounded font-medium ${cat.tintBg} ${cat.tintText}`}>
                          {cat.shortLabel}
                        </span>
                        <span className={`px-2 py-0.5 rounded border font-medium ${status.badgeClass}`}>
                          {status.label}
                        </span>
                        {currentFile.pinned && (
                          <span className="inline-flex items-center gap-1 text-slate-500 font-medium">
                            <Pin className="w-3 h-3" />
                            Pinned
                          </span>
                        )}
                      </div>
                      <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 break-words">
                        {currentFile.name}
                      </h2>
                      <p className="text-xs text-slate-500">
                        {formatMimeLabel(currentFile.mimeType, currentFile.extension, false)}
                        <span aria-hidden="true"> · </span>
                        {currentFile.ownerDisplayName || 'Shared'}
                        <span aria-hidden="true"> · </span>
                        Updated {formatRelativeDate(currentFile.modifiedTime)}
                        {currentFile.sizeBytes > 0 && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="tabular-nums">{formatBytes(currentFile.sizeBytes)}</span>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {activeSafeUrl && (
                        <button
                          type="button"
                          onClick={() => void handleCopyFileLink(currentFile)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
                        >
                          {copiedId === currentFile.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-700" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              Copy Link
                            </>
                          )}
                        </button>
                      )}
                      {activeSafeUrl && (
                        <a
                          href={activeSafeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-opacity hover:opacity-90 whitespace-nowrap ${accent.activeTabClass}`}
                        >
                          Open
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Preview Canvas */}
                  <div className="flex-1 min-h-[220px] max-h-[310px] rounded-lg border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center">
                    {isLoading ? (
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Loading deliverable preview...
                      </div>
                    ) : activeImageUrl ? (
                      <img
                        src={activeImageUrl}
                        alt={currentFile.name}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenImages((prev) => ({ ...prev, [currentFile.id]: true }))
                        }
                        className="w-full h-full object-contain bg-slate-100"
                      />
                    ) : activePreview?.kind === 'text' && activePreview.text ? (
                      <div className="w-full h-full overflow-y-auto p-5 text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-wrap font-sans bg-white">
                        {activePreview.text.slice(0, 1400)}
                      </div>
                    ) : activePreview?.kind === 'table' && activePreview.rows && activePreview.rows.length > 0 ? (
                      <div className="w-full h-full overflow-auto bg-white">
                        <table className="w-full text-left text-xs border-collapse min-w-[480px]">
                          <thead className="bg-slate-50 border-b border-slate-200">
                            <tr>
                              {activePreview.rows[0].map((col, idx) => (
                                <th key={idx} className="px-3 py-2 font-semibold text-slate-700 whitespace-nowrap">
                                  {col}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {activePreview.rows.slice(1, 8).map((row, rIdx) => (
                              <tr key={rIdx}>
                                {row.map((cell, cIdx) => (
                                  <td key={cIdx} className="px-3 py-2 text-slate-600 whitespace-nowrap">
                                    {cell}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-3 p-6 text-center">
                        <div className={`w-14 h-14 rounded-xl flex items-center justify-center ${cat.tintBg} ${cat.tintText}`}>
                          <FileGlyph file={currentFile} className="w-7 h-7" />
                        </div>
                        <div className="space-y-1 max-w-sm">
                          <p className="text-sm font-medium text-slate-800">{currentFile.relativePath}</p>
                          <p className="text-xs text-slate-500">
                            {activePreview?.note ||
                              'Use the Open button above to inspect the full formatted file in Google Drive.'}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()
          ) : null}
        </div>
      </main>

      {/* Optional Presenter Notes Drawer */}
      {showNotes && (
        <div className="px-4 sm:px-6 py-3 bg-slate-900 border-t border-white/10 text-xs text-slate-300 shrink-0">
          <div className="max-w-4xl mx-auto flex items-start gap-2.5">
            <StickyNote className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <span className="font-semibold text-white mr-1.5">Talking point:</span>
              {getPresenterNote()}
            </p>
          </div>
        </div>
      )}

      {/* Bottom Slide Filmstrip & Mobile Arrows */}
      <footer className="px-4 sm:px-6 py-3 border-t border-white/10 bg-slate-950 flex items-center justify-between gap-3 shrink-0">
        <button
          type="button"
          onClick={goPrev}
          aria-label="Previous slide"
          className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-md bg-white/10 text-white"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="flex-1 flex items-center justify-center gap-1.5 overflow-x-auto py-0.5">
          {Array.from({ length: totalSlides }).map((_, idx) => {
            const isCurrent = idx === slideIndex;
            const label =
              idx === 0
                ? 'Cover'
                : idx === totalSlides - 1
                ? 'Summary'
                : orderedFiles[idx - 1].name;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setSlideIndex(idx)}
                aria-label={`Go to slide ${idx + 1}: ${label}`}
                title={label}
                className={`h-2 rounded-full transition-all shrink-0 ${
                  isCurrent ? 'w-7 bg-white' : 'w-2 bg-white/25 hover:bg-white/50'
                }`}
              />
            );
          })}
        </div>

        <button
          type="button"
          onClick={goNext}
          aria-label="Next slide"
          className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-md bg-white/10 text-white"
        >
          <ChevronRight className="w-4 h-4" />
        </button>

        <span className="hidden md:inline text-[11px] text-slate-500 whitespace-nowrap shrink-0">
          Use ← / → or Space to navigate · Esc to exit
        </span>
      </footer>
    </div>
  );
}
