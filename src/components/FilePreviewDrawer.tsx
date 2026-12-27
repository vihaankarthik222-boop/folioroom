import { useEffect, useState } from 'react';
import {
  ExternalLink,
  Pin,
  X,
  Loader2,
  AlertCircle,
  RefreshCw,
  FolderOpen,
  Link2,
  Check,
} from 'lucide-react';
import { ApiAuthError, fetchDriveFilePreview } from '../lib/driveSync';
import { SAMPLE_PREVIEWS } from '../data/sampleDealRoom';
import {
  CATEGORY_META,
  CATEGORY_ORDER,
  REVIEW_STATUS_META,
  REVIEW_STATUS_ORDER,
  copyLinkToClipboard,
  formatAbsoluteDate,
  formatBytes,
  formatMimeLabel,
  resolveReviewStatus,
  sanitizeHttpsUrl,
  type FileCategory,
  type FilePreviewResponse,
  type IndexedFileRecord,
  type ReviewStatus,
} from '../types/dealRoom';
import { FileGlyph } from './FileTypeVisual';

interface FilePreviewDrawerProps {
  file: IndexedFileRecord | null;
  driveToken: string | null;
  isDemoMode?: boolean;
  clientPreviewMode?: boolean;
  onClose: () => void;
  onTogglePin: (file: IndexedFileRecord) => void;
  onChangeCategory: (file: IndexedFileRecord, category: FileCategory) => void;
  onChangeStatus: (file: IndexedFileRecord, status: ReviewStatus) => void;
  onRequestReconnect: () => Promise<string | null>;
  onCopied?: (fileName: string) => void;
}

export function FilePreviewDrawer({
  file,
  driveToken,
  isDemoMode = false,
  clientPreviewMode = false,
  onClose,
  onTogglePin,
  onChangeCategory,
  onChangeStatus,
  onRequestReconnect,
  onCopied,
}: FilePreviewDrawerProps) {
  const [preview, setPreview] = useState<FilePreviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsReconnect, setNeedsReconnect] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
    if (!file || file.isFolder) {
      setPreview(null);
      setError(null);
      setNeedsReconnect(false);
      return;
    }

    setImgFailed(false);

    if (isDemoMode || file.roomId.startsWith('sample_')) {
      setPreview(
        SAMPLE_PREVIEWS[file.id] ?? {
          id: file.id,
          name: file.name,
          mimeType: file.mimeType,
          kind: 'unsupported',
          webViewLink: file.webViewLink,
          note: 'Sample preview not available for this file type.',
        }
      );
      setLoading(false);
      setError(null);
      setNeedsReconnect(false);
      return;
    }

    if (!driveToken) {
      setPreview(null);
      setError(null);
      setNeedsReconnect(true);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    setNeedsReconnect(false);

    fetchDriveFilePreview(driveToken, file.id)
      .then((res) => {
        if (!cancelled) setPreview(res);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiAuthError) {
          setNeedsReconnect(true);
          setError(null);
        } else {
          setError(err instanceof Error ? err.message : 'Unable to load preview.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [file?.id, driveToken, isDemoMode]);

  if (!file) return null;

  const safeExternalUrl = sanitizeHttpsUrl(file.webViewLink || preview?.webViewLink, 600);
  const categoryMeta = CATEGORY_META[file.category];
  const currentStatus = resolveReviewStatus(file);
  const statusMeta = REVIEW_STATUS_META[currentStatus];

  const handleCopy = async () => {
    if (!safeExternalUrl) return;
    const ok = await copyLinkToClipboard(safeExternalUrl);
    if (ok) {
      setCopied(true);
      onCopied?.(file.name);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={file.name}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close preview"
        className="absolute inset-0 bg-slate-950/35 cursor-default"
      />
      <aside className="relative z-10 w-full sm:max-w-xl bg-white sm:border-l border-slate-200 shadow-2xl flex flex-col h-[100dvh]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-4 sm:px-6 py-4 sm:py-5 border-b border-slate-200 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div className={`w-10 h-10 rounded-md flex items-center justify-center shrink-0 ${categoryMeta.tintBg} ${categoryMeta.tintText}`}>
              <FileGlyph file={file} className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-semibold text-slate-900 leading-snug break-words">
                {file.name}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                {formatMimeLabel(file.mimeType, file.extension, file.isFolder)}
                {!file.isFolder && (
                  <>
                    <span aria-hidden="true"> · </span>
                    <span className="tabular-nums">{formatBytes(file.sizeBytes)}</span>
                  </>
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors shrink-0 -mr-1 -mt-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action Row */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 sm:px-6 py-3 bg-slate-50 border-b border-slate-200 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            {clientPreviewMode ? (
              <span
                className={`inline-flex items-center px-2.5 py-1 text-xs font-medium rounded border ${statusMeta.badgeClass}`}
              >
                {statusMeta.label}
              </span>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onTogglePin(file)}
                  className={`inline-flex items-center gap-1.5 px-3 min-h-[36px] text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                    file.pinned
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <Pin className="w-3.5 h-3.5" />
                  {file.pinned ? 'Pinned' : 'Pin'}
                </button>

                {!file.isFolder && (
                  <>
                    <label className="sr-only" htmlFor="drawer-status-select">
                      Review Status
                    </label>
                    <select
                      id="drawer-status-select"
                      value={currentStatus}
                      onChange={(e) => onChangeStatus(file, e.target.value as ReviewStatus)}
                      className="px-2.5 min-h-[36px] text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    >
                      {REVIEW_STATUS_ORDER.map((st) => (
                        <option key={st} value={st}>
                          {REVIEW_STATUS_META[st].label}
                        </option>
                      ))}
                    </select>

                    <label className="sr-only" htmlFor="drawer-category-select">
                      Category
                    </label>
                    <select
                      id="drawer-category-select"
                      value={file.category}
                      onChange={(e) => onChangeCategory(file, e.target.value as FileCategory)}
                      className="px-2.5 min-h-[36px] text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    >
                      {CATEGORY_ORDER.map((cat) => (
                        <option key={cat} value={cat}>
                          {CATEGORY_META[cat].label}
                        </option>
                      ))}
                    </select>
                  </>
                )}
              </>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {safeExternalUrl && (
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1.5 px-3 min-h-[36px] text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                {copied ? (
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
            )}
            {safeExternalUrl && (
              <a
                href={safeExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 min-h-[36px] text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 transition-colors whitespace-nowrap"
              >
                Open in Drive
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* Metadata Grid */}
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 pb-6 border-b border-slate-200 text-sm">
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium text-slate-500">Folder Path</dt>
              <dd className="text-slate-900 mt-1 break-words flex items-center gap-1.5">
                <FolderOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>{file.relativePath}</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Last Modified</dt>
              <dd className="text-slate-900 mt-1 tabular-nums">{formatAbsoluteDate(file.modifiedTime)}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Owner</dt>
              <dd className="text-slate-900 mt-1">{file.ownerDisplayName || 'Google Drive'}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Category</dt>
              <dd className="text-slate-900 mt-1">{categoryMeta.label}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Status</dt>
              <dd className={`mt-1 font-medium ${statusMeta.textClass}`}>{statusMeta.label}</dd>
            </div>
          </dl>

          {/* Live / Sample Content Preview */}
          <section className="space-y-3">
            <h3 className="text-xs font-medium text-slate-500">Document Preview</h3>

            {loading ? (
              <div className="rounded-md border border-slate-200 bg-slate-50 p-10 flex flex-col items-center justify-center gap-3 text-sm text-slate-600">
                <Loader2 className="w-5 h-5 animate-spin text-slate-500" />
                <span>Fetching live preview from Google Drive...</span>
              </div>
            ) : needsReconnect ? (
              <div className="rounded-md border border-amber-200 bg-amber-50 p-5 space-y-3">
                <p className="text-sm text-amber-900">
                  Metadata is loaded from your database index.
                  {clientPreviewMode
                    ? ' Live document preview is unavailable until the Drive session is active.'
                    : ' Reconnect Google Drive to fetch live document contents.'}
                </p>
                {!clientPreviewMode && (
                  <button
                    type="button"
                    onClick={() => void onRequestReconnect()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-amber-900 rounded-md hover:bg-amber-800 transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Reconnect Google Drive
                  </button>
                )}
              </div>
            ) : error ? (
              <div className="rounded-md border border-red-200 bg-red-50 p-4 flex items-start gap-2 text-sm text-red-800">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            ) : preview?.kind === 'text' ? (
              <div className="rounded-md border border-slate-200 bg-slate-50 p-4 max-h-[360px] sm:max-h-[420px] overflow-y-auto">
                <pre className="whitespace-pre-wrap break-words font-sans text-sm text-slate-800 leading-relaxed">
                  {preview.text}
                </pre>
              </div>
            ) : preview?.kind === 'table' && preview.rows && preview.rows.length > 0 ? (
              <div className="space-y-2">
                <div className="rounded-md border border-slate-200 overflow-x-auto max-h-[360px] sm:max-h-[420px]">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-50 sticky top-0 border-b border-slate-200">
                      <tr>
                        {preview.rows[0].map((cell, idx) => (
                          <th key={idx} className="px-3 py-2 font-semibold text-slate-700 whitespace-nowrap">
                            {cell || `Col ${idx + 1}`}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {preview.rows.slice(1).map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-slate-50">
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="px-3 py-2 text-slate-700 whitespace-nowrap tabular-nums">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {preview.note && <p className="text-xs text-slate-500">{preview.note}</p>}
              </div>
            ) : preview?.kind === 'image' && preview.thumbnailLink && !imgFailed ? (
              <div className="space-y-2">
                <div className="rounded-md border border-slate-200 bg-slate-50 overflow-hidden">
                  <img
                    src={preview.thumbnailLink}
                    alt={file.name}
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="w-full max-h-[360px] sm:max-h-[420px] object-contain"
                  />
                </div>
                {preview.note && <p className="text-xs text-slate-500">{preview.note}</p>}
              </div>
            ) : (
              <div className="rounded-md border border-slate-200 bg-slate-50 p-6 text-center space-y-3">
                <p className="text-sm text-slate-600">
                  {preview?.note || 'Direct inline preview is not available for this file format.'}
                </p>
                {safeExternalUrl && (
                  <a
                    href={safeExternalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors"
                  >
                    Open in Google Drive
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
}
