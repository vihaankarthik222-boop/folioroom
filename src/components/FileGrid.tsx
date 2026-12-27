import { useState } from 'react';
import { Pin, ChevronRight, Link2, Check } from 'lucide-react';
import {
  CATEGORY_META,
  REVIEW_STATUS_META,
  copyLinkToClipboard,
  formatBytes,
  formatMimeLabel,
  formatRelativeDate,
  resolveReviewStatus,
  sanitizeHttpsUrl,
  type IndexedFileRecord,
} from '../types/dealRoom';
import { FileCardPreview } from './FileTypeVisual';

interface FileGridProps {
  items: IndexedFileRecord[];
  clientPreviewMode?: boolean;
  onOpenFile: (file: IndexedFileRecord) => void;
  onTogglePin: (file: IndexedFileRecord) => void;
  onCopied?: (fileName: string) => void;
}

export function FileGrid({
  items,
  clientPreviewMode = false,
  onOpenFile,
  onTogglePin,
  onCopied,
}: FileGridProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (e: React.MouseEvent, file: IndexedFileRecord) => {
    e.stopPropagation();
    const safeUrl = sanitizeHttpsUrl(file.webViewLink, 600);
    if (!safeUrl) return;
    const ok = await copyLinkToClipboard(safeUrl);
    if (ok) {
      setCopiedId(file.id);
      onCopied?.(file.name);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === file.id ? null : prev));
      }, 2000);
    }
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {items.map((file) => {
        const meta = CATEGORY_META[file.category];
        const status = resolveReviewStatus(file);
        const statusMeta = REVIEW_STATUS_META[status];
        const hasSafeUrl = Boolean(sanitizeHttpsUrl(file.webViewLink, 600));
        const isCopied = copiedId === file.id;

        return (
          <div
            key={file.id}
            className="group bg-white border border-slate-200 rounded-lg overflow-hidden transition-colors duration-150 hover:border-slate-300 flex flex-col"
          >
            <button
              type="button"
              onClick={() => onOpenFile(file)}
              className="text-left w-full flex-1 flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
            >
              <FileCardPreview file={file} />
              <div className="p-4 flex-1 flex flex-col justify-between gap-3 w-full">
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-medium text-slate-900 leading-snug line-clamp-2 group-hover:text-blue-700 transition-colors">
                      {file.name}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 truncate">
                    {file.isFolder ? (
                      <>Folder</>
                    ) : (
                      <>
                        {meta.shortLabel}
                        <span aria-hidden="true"> · </span>
                        {formatMimeLabel(file.mimeType, file.extension, false)}
                        {file.sizeBytes > 0 && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="tabular-nums">{formatBytes(file.sizeBytes)}</span>
                          </>
                        )}
                      </>
                    )}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs text-slate-500">
                  {!file.isFolder ? (
                    <span
                      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded border whitespace-nowrap ${statusMeta.badgeClass}`}
                    >
                      {statusMeta.label}
                    </span>
                  ) : (
                    <span className="truncate tabular-nums">
                      {formatRelativeDate(file.modifiedTime)}
                    </span>
                  )}
                  {file.isFolder ? (
                    <span className="inline-flex items-center gap-0.5 text-slate-600 font-medium shrink-0">
                      Open
                      <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  ) : (
                    <span className="truncate tabular-nums text-[11px] text-slate-500">
                      {formatRelativeDate(file.modifiedTime)}
                    </span>
                  )}
                </div>
              </div>
            </button>

            {!file.isFolder && (
              <div className="flex items-center justify-between gap-2 px-3.5 py-2 bg-slate-50/70 border-t border-slate-100">
                <button
                  type="button"
                  onClick={(e) => void handleCopy(e, file)}
                  disabled={!hasSafeUrl}
                  className="inline-flex items-center gap-1.5 px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 rounded transition-colors disabled:opacity-40 whitespace-nowrap"
                >
                  {isCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                      <span className="text-emerald-700">Copied</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="w-3.5 h-3.5" />
                      <span>Copy Link</span>
                    </>
                  )}
                </button>

                {!clientPreviewMode && (
                  <button
                    type="button"
                    onClick={() => onTogglePin(file)}
                    aria-label={file.pinned ? `Unpin ${file.name}` : `Pin ${file.name}`}
                    className={`p-1.5 rounded transition-colors shrink-0 ${
                      file.pinned
                        ? 'text-slate-900 hover:text-slate-700'
                        : 'text-slate-400 hover:text-slate-700'
                    }`}
                  >
                    <Pin className={`w-3.5 h-3.5 ${file.pinned ? 'fill-slate-900' : ''}`} />
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
