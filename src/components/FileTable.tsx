import { useState } from 'react';
import { Pin, Link2, Check } from 'lucide-react';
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
import { FileGlyph } from './FileTypeVisual';

interface FileTableProps {
  items: IndexedFileRecord[];
  clientPreviewMode?: boolean;
  onOpenFile: (file: IndexedFileRecord) => void;
  onTogglePin: (file: IndexedFileRecord) => void;
  onCopied?: (fileName: string) => void;
}

export function FileTable({
  items,
  clientPreviewMode = false,
  onOpenFile,
  onTogglePin,
  onCopied,
}: FileTableProps) {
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
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left border-collapse text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Format</th>
              <th className="px-4 py-3 text-right">Size</th>
              <th className="px-4 py-3 text-right">Modified</th>
              <th className="px-4 py-3 text-right">Link</th>
              {!clientPreviewMode && <th className="px-4 py-3 w-12 text-right">Pin</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {items.map((file) => {
              const meta = CATEGORY_META[file.category];
              const status = resolveReviewStatus(file);
              const statusMeta = REVIEW_STATUS_META[status];
              const hasSafeUrl = Boolean(sanitizeHttpsUrl(file.webViewLink, 600));
              const isCopied = copiedId === file.id;

              return (
                <tr
                  key={file.id}
                  onClick={() => onOpenFile(file)}
                  className="hover:bg-slate-50 transition-colors cursor-pointer group"
                >
                  <td className="px-4 py-2.5 max-w-[280px]">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className={`shrink-0 ${file.isFolder ? 'text-slate-500' : meta.tintText}`}>
                        <FileGlyph file={file} className="w-4 h-4" />
                      </span>
                      <span className="font-medium text-slate-900 group-hover:text-blue-700 truncate">
                        {file.name}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    {file.isFolder ? (
                      <span className="text-xs text-slate-400">—</span>
                    ) : (
                      <span
                        className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded border ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-600 whitespace-nowrap">
                    {file.isFolder ? 'Folder' : meta.label}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-600 whitespace-nowrap">
                    {formatMimeLabel(file.mimeType, file.extension, file.isFolder)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                    {file.isFolder ? '—' : formatBytes(file.sizeBytes)}
                  </td>
                  <td className="px-4 py-2.5 text-right text-xs text-slate-500 tabular-nums whitespace-nowrap">
                    {formatRelativeDate(file.modifiedTime)}
                  </td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                    {!file.isFolder && (
                      <button
                        type="button"
                        onClick={(e) => void handleCopy(e, file)}
                        disabled={!hasSafeUrl}
                        aria-label={`Copy link for ${file.name}`}
                        className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 rounded transition-colors disabled:opacity-40"
                      >
                        {isCopied ? (
                          <Check className="w-3.5 h-3.5 text-emerald-700" />
                        ) : (
                          <Link2 className="w-3.5 h-3.5" />
                        )}
                        <span>{isCopied ? 'Copied' : 'Copy'}</span>
                      </button>
                    )}
                  </td>
                  {!clientPreviewMode && (
                    <td className="px-4 py-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                      {!file.isFolder && (
                        <button
                          type="button"
                          onClick={() => onTogglePin(file)}
                          aria-label={file.pinned ? `Unpin ${file.name}` : `Pin ${file.name}`}
                          className={`p-1 rounded transition-colors ${
                            file.pinned
                              ? 'text-slate-900 hover:text-slate-700'
                              : 'text-slate-300 hover:text-slate-700'
                          }`}
                        >
                          <Pin className={`w-3.5 h-3.5 ${file.pinned ? 'fill-slate-900' : ''}`} />
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
