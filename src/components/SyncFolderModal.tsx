import { useEffect, useState } from 'react';
import { Folder, Link2, Loader2, Search, X, RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react';
import { ApiAuthError, listDriveFolders, type SyncProgressStage } from '../lib/driveSync';
import {
  extractDriveFolderId,
  formatRelativeDate,
  type DriveFolderOption,
} from '../types/dealRoom';

interface SyncFolderModalProps {
  open: boolean;
  driveToken: string | null;
  onClose: () => void;
  onRequestReconnect: () => Promise<string | null>;
  onSync: (params: {
    folderIdentifier: string;
    clientName: string;
    description: string;
    onProgress: (stage: SyncProgressStage) => void;
  }) => Promise<void>;
}

export function SyncFolderModal({
  open,
  driveToken,
  onClose,
  onRequestReconnect,
  onSync,
}: SyncFolderModalProps) {
  const [mode, setMode] = useState<'browse' | 'url'>('browse');
  const [searchTerm, setSearchTerm] = useState('');
  const [folders, setFolders] = useState<DriveFolderOption[]>([]);
  const [loadingFolders, setLoadingFolders] = useState(false);
  const [folderError, setFolderError] = useState<string | null>(null);
  const [selectedFolder, setSelectedFolder] = useState<DriveFolderOption | null>(null);
  const [folderUrlInput, setFolderUrlInput] = useState('');
  const [clientName, setClientName] = useState('');
  const [description, setDescription] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [progress, setProgress] = useState<SyncProgressStage | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setSyncError(null);
    setProgress(null);
    setFolderError(null);
  }, [open]);

  useEffect(() => {
    if (!open || mode !== 'browse') return;
    if (!driveToken) {
      setFolders([]);
      setFolderError('Reconnect Google Drive to browse your live folders, or switch to Folder URL.');
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoadingFolders(true);
      setFolderError(null);
      try {
        const results = await listDriveFolders(driveToken, searchTerm);
        if (!cancelled) setFolders(results);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiAuthError) {
          setFolderError('Google Drive session expired. Reconnect below to load folders.');
        } else {
          setFolderError(err instanceof Error ? err.message : 'Unable to load Google Drive folders.');
        }
      } finally {
        if (!cancelled) setLoadingFolders(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, mode, driveToken, searchTerm]);

  if (!open) return null;

  const parsedUrlId = extractDriveFolderId(folderUrlInput);
  const canSubmit =
    !isSyncing &&
    (mode === 'browse' ? Boolean(selectedFolder) : Boolean(parsedUrlId));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    const identifier = mode === 'browse' ? selectedFolder!.id : folderUrlInput.trim();
    setIsSyncing(true);
    setSyncError(null);
    setProgress({ stage: 'connecting', message: 'Preparing sync...' });

    try {
      await onSync({
        folderIdentifier: identifier,
        clientName,
        description,
        onProgress: setProgress,
      });
      setSelectedFolder(null);
      setFolderUrlInput('');
      setClientName('');
      setDescription('');
      setProgress(null);
      onClose();
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Folder sync failed.');
      setProgress(null);
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sync-modal-title"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-2xl bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-200">
          <div>
            <h2 id="sync-modal-title" className="text-lg font-semibold text-slate-900">
              Connect Google Drive Folder
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Select a project folder to index all nested deliverables, decks, and specs into your deal room.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSyncing}
            aria-label="Close modal"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* Source Selector Tabs */}
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            <button
              type="button"
              onClick={() => setMode('browse')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                mode === 'browse'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Browse Drive Folders
            </button>
            <button
              type="button"
              onClick={() => setMode('url')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                mode === 'url'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Paste Folder URL or ID
            </button>
          </div>

          {mode === 'browse' ? (
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search your Google Drive folders..."
                  className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              {!driveToken && (
                <div className="flex items-center justify-between gap-3 p-3 rounded-md border border-amber-200 bg-amber-50 text-sm text-amber-900">
                  <span>Google Drive connection needs to be refreshed to list folders.</span>
                  <button
                    type="button"
                    onClick={() => void onRequestReconnect()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-amber-900 text-white rounded hover:bg-amber-800 whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Reconnect
                  </button>
                </div>
              )}

              {folderError && driveToken && (
                <div className="flex items-center gap-2 p-3 rounded-md border border-red-200 bg-red-50 text-sm text-red-800">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{folderError}</span>
                </div>
              )}

              <div className="border border-slate-200 rounded-md divide-y divide-slate-200 max-h-56 overflow-y-auto">
                {loadingFolders ? (
                  <div className="p-4 space-y-2.5">
                    {[1, 2, 3].map((row) => (
                      <div key={row} className="h-9 bg-slate-100 rounded animate-pulse" />
                    ))}
                  </div>
                ) : folders.length === 0 ? (
                  <div className="p-6 text-center text-sm text-slate-500">
                    {searchTerm
                      ? `No Google Drive folders match "${searchTerm}".`
                      : 'No accessible folders found in Google Drive.'}
                  </div>
                ) : (
                  folders.map((folder) => {
                    const isSelected = selectedFolder?.id === folder.id;
                    return (
                      <button
                        type="button"
                        key={folder.id}
                        onClick={() => {
                          setSelectedFolder(folder);
                          if (!clientName) setClientName('');
                        }}
                        className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors ${
                          isSelected ? 'bg-blue-50/80' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Folder
                            className={`w-4 h-4 shrink-0 ${
                              isSelected ? 'text-blue-700' : 'text-slate-400'
                            }`}
                          />
                          <div className="min-w-0">
                            <p
                              className={`text-sm font-medium truncate ${
                                isSelected ? 'text-blue-900' : 'text-slate-900'
                              }`}
                            >
                              {folder.name}
                            </p>
                            <p className="text-xs text-slate-500 truncate">
                              {folder.ownerDisplayName || 'Google Drive'}
                              <span aria-hidden="true"> · </span>
                              <span className="tabular-nums">
                                Updated {formatRelativeDate(folder.modifiedTime)}
                              </span>
                            </p>
                          </div>
                        </div>
                        {isSelected && (
                          <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0" />
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <label htmlFor="folder-url-input" className="block text-sm font-medium text-slate-700">
                Google Drive Folder URL or ID
              </label>
              <div className="relative">
                <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="folder-url-input"
                  type="text"
                  value={folderUrlInput}
                  onChange={(e) => setFolderUrlInput(e.target.value)}
                  placeholder="https://drive.google.com/drive/folders/..."
                  className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
              {folderUrlInput.trim() && (
                <p className={`text-xs ${parsedUrlId ? 'text-emerald-700' : 'text-red-700'}`}>
                  {parsedUrlId
                    ? `Detected folder ID: ${parsedUrlId}`
                    : 'Enter a valid Google Drive folder URL or folder ID.'}
                </p>
              )}
            </div>
          )}

          {/* Optional Deal Room Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
            <div>
              <label htmlFor="client-name-input" className="block text-xs font-medium text-slate-700 mb-1.5">
                Client or Account Name (optional)
              </label>
              <input
                id="client-name-input"
                type="text"
                maxLength={120}
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g. Northwind Logistics"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
            <div>
              <label htmlFor="room-desc-input" className="block text-xs font-medium text-slate-700 mb-1.5">
                Engagement Summary (optional)
              </label>
              <input
                id="room-desc-input"
                type="text"
                maxLength={500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Q4 architecture & launch deliverables"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          {progress && (
            <div className="flex items-center gap-3 px-4 py-3 rounded-md bg-slate-50 border border-slate-200 text-sm text-slate-700">
              {progress.stage === 'complete' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              ) : (
                <Loader2 className="w-4 h-4 text-blue-700 animate-spin shrink-0" />
              )}
              <span>{progress.message}</span>
            </div>
          )}

          {syncError && (
            <div
              role="alert"
              className="flex items-start gap-2 px-4 py-3 rounded-md bg-red-50 border border-red-200 text-sm text-red-800"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{syncError}</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-4 px-6 py-4 bg-slate-50 border-t border-slate-200">
          <p className="text-xs text-slate-500 hidden sm:block">
            Indexes up to 500 items across 6 subfolder levels (read-only).
          </p>
          <div className="flex items-center gap-3 ml-auto">
            <button
              type="button"
              onClick={onClose}
              disabled={isSyncing}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              {isSyncing && <Loader2 className="w-4 h-4 animate-spin" />}
              {isSyncing ? 'Syncing...' : 'Sync & Index Folder'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
