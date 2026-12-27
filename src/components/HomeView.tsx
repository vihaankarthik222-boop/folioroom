import { useState } from 'react';
import {
  Folder,
  FolderPlus,
  RefreshCw,
  ArrowRight,
  Clock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  CATEGORY_META,
  REVIEW_STATUS_META,
  formatBytes,
  formatRelativeDate,
  getRoomAccent,
  getRoomDisplayName,
  resolveReviewStatus,
  sanitizeHttpsUrl,
  type DealRoomRecord,
  type IndexedFileRecord,
} from '../types/dealRoom';
import { FileGlyph } from './FileTypeVisual';

interface HomeViewProps {
  userName: string;
  rooms: DealRoomRecord[];
  activeRoom: DealRoomRecord | null;
  recentFiles: IndexedFileRecord[];
  loadingRooms: boolean;
  driveConnected: boolean;
  isDemoMode: boolean;
  clientPreviewMode: boolean;
  hasSampleLoaded: boolean;
  isSyncingRoom: boolean;
  onConnectFolder: () => void;
  onLoadSample: () => void;
  onReconnectDrive: () => void;
  onSelectRoom: (roomId: string) => void;
  onOpenAllFiles: () => void;
  onOpenHistory: () => void;
  onOpenFile: (file: IndexedFileRecord) => void;
  onQuickSync: () => void;
}

const EMPTY_HERO_IMAGE = '/src/assets/images/deal_room_empty_1798113738935.jpg';

export function HomeView({
  userName,
  rooms,
  activeRoom,
  recentFiles,
  loadingRooms,
  driveConnected,
  isDemoMode,
  clientPreviewMode,
  hasSampleLoaded,
  isSyncingRoom,
  onConnectFolder,
  onLoadSample,
  onReconnectDrive,
  onSelectRoom,
  onOpenAllFiles,
  onOpenHistory,
  onOpenFile,
  onQuickSync,
}: HomeViewProps) {
  const [imgError, setImgError] = useState(false);
  const [brokenLogos, setBrokenLogos] = useState<Record<string, boolean>>({});

  const totalFiles = rooms.reduce((acc, r) => acc + r.fileCount, 0);
  const totalFolders = rooms.reduce((acc, r) => acc + r.folderCount, 0);
  const totalBytes = rooms.reduce((acc, r) => acc + r.totalBytes, 0);

  return (
    <div className="space-y-8">
      {/* Executive Welcome Header */}
      <section className="pb-6 border-b border-slate-200 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-slate-500">
            FolioRoom Home
            {!clientPreviewMode && (
              <>
                <span aria-hidden="true"> · </span>
                <span className={isDemoMode ? 'text-blue-700' : driveConnected ? 'text-emerald-700' : 'text-amber-700'}>
                  {isDemoMode
                    ? 'Sample Deal Room preview'
                    : driveConnected
                    ? 'Google Drive connected'
                    : 'Drive reconnect needed for live sync'}
                </span>
              </>
            )}
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 [text-wrap:balance]">
            {clientPreviewMode
              ? activeRoom
                ? getRoomDisplayName(activeRoom)
                : 'Client Project Deal Room'
              : `Welcome back, ${userName}`}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {clientPreviewMode
              ? 'Read-only client hub featuring approved deliverables, presentation decks, technical specs, and supporting documents.'
              : 'Organize connected Google Drive project folders into searchable client deal rooms. Load a sample room anytime or connect your own folder to begin.'}
          </p>
        </div>

        {!clientPreviewMode && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {!hasSampleLoaded && (
              <button
                type="button"
                onClick={onLoadSample}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5 text-slate-500" />
                Load Sample Deal Room
              </button>
            )}
            {!isDemoMode && !driveConnected && (
              <button
                type="button"
                onClick={onReconnectDrive}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-md hover:bg-amber-100 transition-colors whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Reconnect Google Drive
              </button>
            )}
            {!isDemoMode && activeRoom && driveConnected && (
              <button
                type="button"
                onClick={onQuickSync}
                disabled={isSyncingRoom}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncingRoom ? 'animate-spin' : ''}`} />
                {isSyncingRoom ? 'Syncing...' : 'Sync Active Room'}
              </button>
            )}
            <button
              type="button"
              onClick={onConnectFolder}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              Connect Folder
            </button>
          </div>
        )}
      </section>

      {loadingRooms && rooms.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-36 bg-white border border-slate-200 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : rooms.length === 0 ? (
        /* First-Time Empty Home */
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-2 items-stretch">
            <div className="min-h-[220px] lg:min-h-[300px] bg-slate-100 relative overflow-hidden">
              {!imgError ? (
                <img
                  src={EMPTY_HERO_IMAGE}
                  alt="Organized architectural specification sheets and blank portfolio binders"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-slate-100 to-slate-200" />
              )}
            </div>
            <div className="p-6 sm:p-10 flex flex-col justify-center space-y-5">
              <div className="space-y-2">
                <h2 className="text-xl font-semibold text-slate-900">
                  Connect your first Google Drive project folder
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Pick any folder from your Drive (or Shared Drives) or explore the sample deal room to see mock decks, specs, contracts, and status badges right away.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onConnectFolder}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <FolderPlus className="w-4 h-4" />
                  Connect Google Drive Folder
                </button>
                <button
                  type="button"
                  onClick={onLoadSample}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  Load Sample Deal Room
                </button>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <>
          {/* Unboxed Portfolio Totals */}
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-6 pb-6 border-b border-slate-200">
            <div>
              <p className="text-xs text-slate-500">Deal Rooms</p>
              <p className="text-2xl font-mono font-medium text-slate-900 tabular-nums mt-1">
                {rooms.length}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Indexed Files</p>
              <p className="text-2xl font-mono font-medium text-slate-900 tabular-nums mt-1">
                {totalFiles}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Subfolders</p>
              <p className="text-2xl font-mono font-medium text-slate-900 tabular-nums mt-1">
                {totalFolders}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Total Indexed Size</p>
              <p className="text-2xl font-mono font-medium text-slate-900 tabular-nums mt-1">
                {formatBytes(totalBytes)}
              </p>
            </div>
          </section>

          {/* Connected Deal Rooms Grid */}
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-base font-semibold text-slate-900">
                {clientPreviewMode ? 'Project Deal Rooms' : 'Connected Deal Rooms'}
              </h2>
              <button
                type="button"
                onClick={onOpenAllFiles}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
              >
                Browse Active Room
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {rooms.map((room) => {
                const isActive = room.id === activeRoom?.id;
                const accent = getRoomAccent(room);
                const displayName = getRoomDisplayName(room);
                const safeLogo = room.logoUrl && !brokenLogos[room.id] ? sanitizeHttpsUrl(room.logoUrl, 500) : '';
                return (
                  <div
                    key={room.id}
                    className={`bg-white border rounded-lg p-5 flex flex-col justify-between gap-4 transition-colors ${
                      isActive ? accent.borderClass : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {safeLogo ? (
                            <img
                              src={safeLogo}
                              alt=""
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setBrokenLogos((prev) => ({ ...prev, [room.id]: true }))
                              }
                              className="w-6 h-6 rounded object-contain bg-slate-50 border border-slate-200 p-0.5 shrink-0"
                            />
                          ) : (
                            <span
                              className={`w-6 h-6 rounded inline-flex items-center justify-center shrink-0 ${accent.softBgClass} ${accent.textClass}`}
                            >
                              <Folder className="w-3.5 h-3.5" />
                            </span>
                          )}
                          <h3 className="text-sm font-semibold text-slate-900 truncate">
                            {displayName}
                          </h3>
                        </div>
                        {!clientPreviewMode && (
                          <span className="text-xs text-slate-500 whitespace-nowrap shrink-0">
                            {room.id.startsWith('sample_') ? 'Demo' : room.lastSyncStatus === 'synced' ? 'Synced' : 'Needs check'}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 truncate">
                        {room.clientName || 'Client Project'}
                        <span aria-hidden="true"> · </span>
                        <span className="tabular-nums">{room.fileCount} files</span>
                        <span aria-hidden="true"> · </span>
                        <span className="tabular-nums">{formatBytes(room.totalBytes)}</span>
                      </p>
                      {room.description && (
                        <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                          {room.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                      <span className="text-[11px] text-slate-500 tabular-nums">
                        Updated {formatRelativeDate(room.lastSyncedAt)}
                      </span>
                      <div className="flex items-center gap-3">
                        {!clientPreviewMode && (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectRoom(room.id);
                              onOpenHistory();
                            }}
                            className="text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap"
                          >
                            History
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            onSelectRoom(room.id);
                            onOpenAllFiles();
                          }}
                          className={`inline-flex items-center gap-1 text-xs font-medium hover:underline whitespace-nowrap ${accent.linkClass}`}
                        >
                          Open
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Recently Updated Files */}
          {activeRoom && recentFiles.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-base font-semibold text-slate-900 truncate">
                  Recently Updated in {getRoomDisplayName(activeRoom)}
                </h2>
                <button
                  type="button"
                  onClick={onOpenAllFiles}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
                >
                  View all files
                </button>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
                {recentFiles.map((file) => {
                  const meta = CATEGORY_META[file.category];
                  const statusMeta = REVIEW_STATUS_META[resolveReviewStatus(file)];
                  return (
                    <button
                      key={file.id}
                      type="button"
                      onClick={() => onOpenFile(file)}
                      className="w-full px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 text-left hover:bg-slate-50 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className={`shrink-0 ${meta.tintText}`}>
                          <FileGlyph file={file} className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate">{file.name}</p>
                          <p className="text-xs text-slate-500 truncate">
                            {meta.shortLabel}
                            <span aria-hidden="true"> · </span>
                            {file.relativePath}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 pl-7 sm:pl-0">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded border whitespace-nowrap ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                        <div className="flex items-center gap-1.5 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          {formatRelativeDate(file.modifiedTime)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}

      {/* How FolioRoom Works Overview (hidden in Client Preview Mode) */}
      {!clientPreviewMode && (
        <section className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-900">How to Enable &amp; Use FolioRoom</h2>
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 whitespace-nowrap">
              <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
              Read-only Drive sync
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-slate-900">01. Authorize or Try Sample Mode</p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Click Load Sample Deal Room to explore immediately, or sign in with any Google account to grant read-only Google Drive access.
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-slate-900">02. Sync a Project Folder</p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Click Connect Folder to pick a folder from Google Drive or paste its URL. All nested files are indexed into your private database automatically.
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-slate-900">03. Share with Client Preview Mode</p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Toggle Client Preview in the top bar to hide sync controls, instructions, and edit buttons for a clean, read-only client presentation.
              </p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
