import { useCallback, useEffect, useMemo, useState } from 'react';
import { type User } from 'firebase/auth';
import {
  Folder,
  FolderPlus,
  RefreshCw,
  Search,
  LayoutGrid,
  List,
  LogOut,
  History,
  Settings,
  Menu,
  X,
  Pin,
  ChevronRight,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Home,
  Eye,
  EyeOff,
  ShieldCheck,
  Presentation,
} from 'lucide-react';
import { clearAccessToken, googleSignIn, initAuth, logout } from './lib/firebase';
import {
  ApiAuthError,
  deleteDealRoomIndex,
  fetchDealRooms,
  fetchRoomFiles,
  fetchSyncRuns,
  syncAndIndexFolder,
  toggleFilePinned,
  updateDealRoomMeta,
  updateFileCategory,
  updateFileReviewStatus,
  type SyncProgressStage,
} from './lib/driveSync';
import {
  CATEGORY_META,
  CATEGORY_ORDER,
  REVIEW_STATUS_META,
  createEmptyCategoryCounts,
  formatBytes,
  formatRelativeDate,
  getRoomAccent,
  getRoomDisplayName,
  resolveReviewStatus,
  sanitizeHttpsUrl,
  type DealRoomRecord,
  type FileCategory,
  type IndexedFileRecord,
  type ReviewStatus,
  type SyncRunRecord,
} from './types/dealRoom';
import {
  SAMPLE_DEAL_ROOM,
  SAMPLE_FILES,
  SAMPLE_ROOM_ID,
  SAMPLE_SYNC_RUNS,
} from './data/sampleDealRoom';
import { SignedOutScreen } from './components/SignedOutScreen';
import { FileGrid } from './components/FileGrid';
import { FileTable } from './components/FileTable';
import { FilePreviewDrawer } from './components/FilePreviewDrawer';
import { SyncFolderModal } from './components/SyncFolderModal';
import { SyncHistoryView } from './components/SyncHistoryView';
import { RoomSettingsModal, type RoomBrandingUpdate } from './components/RoomSettingsModal';
import { PrivacySecurityModal } from './components/PrivacySecurityModal';
import { DealRoomAiPanel } from './components/DealRoomAiPanel';
import { ReadinessBar } from './components/ReadinessBar';
import { ClientUpdateModal } from './components/ClientUpdateModal';
import { PresentRoomModal } from './components/PresentRoomModal';
import { ConfirmModal } from './components/ConfirmModal';
import { HomeView } from './components/HomeView';
import { TabInstructions, type PortalTab } from './components/TabInstructions';

type SortKey = 'modified' | 'name' | 'size' | 'category';

export default function App() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [rooms, setRooms] = useState<DealRoomRecord[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);

  const [files, setFiles] = useState<IndexedFileRecord[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);

  const [syncRuns, setSyncRuns] = useState<SyncRunRecord[]>([]);
  const [loadingRuns, setLoadingRuns] = useState(false);

  const [viewFilter, setViewFilter] = useState<PortalTab>('home');
  const [instructionsExpanded, setInstructionsExpanded] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('modified');
  const [layoutMode, setLayoutMode] = useState<'grid' | 'table'>('grid');
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);

  const [selectedFile, setSelectedFile] = useState<IndexedFileRecord | null>(null);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletingRoom, setDeletingRoom] = useState(false);

  const [isSyncingRoom, setIsSyncingRoom] = useState(false);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [clientPreviewMode, setClientPreviewMode] = useState(false);
  const [sampleFilesState, setSampleFilesState] = useState<IndexedFileRecord[]>(SAMPLE_FILES);
  const [privacyModalTab, setPrivacyModalTab] = useState<'privacy' | 'terms' | null>(null);
  const [brokenLogos, setBrokenLogos] = useState<Record<string, boolean>>({});
  const [statusFilter, setStatusFilter] = useState<'all' | ReviewStatus>('all');
  const [clientUpdateOpen, setClientUpdateOpen] = useState(false);
  const [presentOpen, setPresentOpen] = useState(false);

  const switchTab = useCallback((nextTab: PortalTab) => {
    setViewFilter(nextTab);
    if (nextTab !== 'home') {
      setInstructionsExpanded(true);
    }
    setMobileNavOpen(false);
  }, []);

  const toggleClientPreview = useCallback(() => {
    setClientPreviewMode((prev) => {
      const next = !prev;
      if (next && viewFilter === 'history') {
        setViewFilter('all');
      }
      setMobileNavOpen(false);
      return next;
    });
  }, [viewFilter]);

  const showToast = useCallback((kind: 'success' | 'error', message: string) => {
    setToast({ kind, message });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  }, []);

  const loadRooms = useCallback(
    async (uid: string, preferRoomId?: string | null) => {
      setLoadingRooms(true);
      try {
        const list = await fetchDealRooms(uid);
        setRooms(list);
        setActiveRoomId((current) => {
          if (preferRoomId && list.some((r) => r.id === preferRoomId)) return preferRoomId;
          if (current && list.some((r) => r.id === current)) return current;
          return list[0]?.id ?? null;
        });
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'Unable to load deal rooms.');
      } finally {
        setLoadingRooms(false);
      }
    },
    [showToast]
  );

  const loadRoomContents = useCallback(
    async (uid: string, roomId: string) => {
      setLoadingFiles(true);
      setLoadingRuns(true);
      try {
        const [loadedFiles, loadedRuns] = await Promise.all([
          fetchRoomFiles(uid, roomId),
          fetchSyncRuns(uid, roomId),
        ]);
        setFiles(loadedFiles);
        setSyncRuns(loadedRuns);
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'Unable to load indexed files.');
      } finally {
        setLoadingFiles(false);
        setLoadingRuns(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    const unsubscribe = initAuth(({ user: signedInUser, accessToken }) => {
      setUser(signedInUser);
      setDriveToken(accessToken);
      setIsCheckingAuth(false);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!user) {
      if (!isDemoMode) {
        setRooms([]);
        setFiles([]);
        setSyncRuns([]);
        setActiveRoomId(null);
        setSelectedFile(null);
      }
      return;
    }
    void loadRooms(user.uid);
  }, [user, isDemoMode, loadRooms]);

  useEffect(() => {
    if (!activeRoomId) {
      setFiles([]);
      setSyncRuns([]);
      setCurrentFolderId(null);
      return;
    }
    setCurrentFolderId(null);
    setSelectedFile(null);
    setStatusFilter('all');
    if (activeRoomId === SAMPLE_ROOM_ID) {
      setFiles(sampleFilesState);
      setSyncRuns(SAMPLE_SYNC_RUNS);
      setLoadingFiles(false);
      setLoadingRuns(false);
      return;
    }
    if (!user) {
      setFiles([]);
      setSyncRuns([]);
      return;
    }
    void loadRoomContents(user.uid, activeRoomId);
  }, [user, activeRoomId, loadRoomContents, sampleFilesState]);

  const handleLoadSample = useCallback(() => {
    setRooms((prev) =>
      prev.some((r) => r.id === SAMPLE_ROOM_ID) ? prev : [SAMPLE_DEAL_ROOM, ...prev]
    );
    setSampleFilesState(SAMPLE_FILES);
    setActiveRoomId(SAMPLE_ROOM_ID);
    setFiles(SAMPLE_FILES);
    setSyncRuns(SAMPLE_SYNC_RUNS);
    if (!user) {
      setIsDemoMode(true);
    }
    setViewFilter('home');
    setMobileNavOpen(false);
    showToast('success', 'Loaded sample deal room with mock decks, specs, and contracts.');
  }, [user, showToast]);

  const handleSignIn = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setDriveToken(result.accessToken);
    } catch (err) {
      setAuthNotice(
        err instanceof Error && err.message.includes('permission')
          ? err.message
          : 'Sign-in was cancelled or blocked. Please allow pop-ups and try again.'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleReconnectDrive = async (): Promise<string | null> => {
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setDriveToken(result.accessToken);
      showToast('success', 'Google Drive connected.');
      return result.accessToken;
    } catch {
      showToast('error', 'Unable to reconnect Google Drive. Please allow pop-ups and try again.');
      return null;
    }
  };

  const handleLogout = async () => {
    try {
      if (user) {
        await logout();
      }
      setUser(null);
      setDriveToken(null);
      setIsDemoMode(false);
      setClientPreviewMode(false);
      setRooms([]);
      setFiles([]);
      setSyncRuns([]);
      setActiveRoomId(null);
      setSelectedFile(null);
      setViewFilter('home');
      setSearchQuery('');
      setCurrentFolderId(null);
      setMobileNavOpen(false);
    } catch {
      showToast('error', 'Unable to sign out right now. Please try again.');
    }
  };

  const activeRoom = useMemo(
    () => rooms.find((r) => r.id === activeRoomId) ?? null,
    [rooms, activeRoomId]
  );

  const activeAccent = useMemo(() => getRoomAccent(activeRoom), [activeRoom]);

  const handleSyncFromModal = async (params: {
    folderIdentifier: string;
    clientName: string;
    description: string;
    onProgress: (stage: SyncProgressStage) => void;
  }) => {
    if (!user) return;
    let token = driveToken;
    if (!token) {
      token = await handleReconnectDrive();
      if (!token) throw new Error('Google Drive sign-in is required to sync a folder.');
    }

    try {
      const summary = await syncAndIndexFolder({
        token,
        ownerId: user.uid,
        syncedBy: user.displayName || user.email || 'Workspace Member',
        folderIdentifier: params.folderIdentifier,
        clientName: params.clientName,
        description: params.description,
        onProgress: params.onProgress,
      });

      await loadRooms(user.uid, summary.roomId);
      setActiveRoomId(summary.roomId);
      await loadRoomContents(user.uid, summary.roomId);
      switchTab('all');
      showToast(
        'success',
        `Indexed ${summary.fileCount} files in "${summary.folderName}" (+${summary.addedCount} added, ${summary.updatedCount} updated).`
      );
    } catch (err) {
      if (err instanceof ApiAuthError) {
        clearAccessToken();
        setDriveToken(null);
      }
      throw err;
    }
  };

  const handleQuickResync = async () => {
    if (!user || !activeRoom) return;
    let token = driveToken;
    if (!token) {
      token = await handleReconnectDrive();
      if (!token) return;
    }
    setIsSyncingRoom(true);
    try {
      const summary = await syncAndIndexFolder({
        token,
        ownerId: user.uid,
        syncedBy: user.displayName || user.email || 'Workspace Member',
        folderIdentifier: activeRoom.folderId,
      });
      await Promise.all([
        loadRooms(user.uid, summary.roomId),
        loadRoomContents(user.uid, summary.roomId),
      ]);
      showToast(
        'success',
        `Synced ${summary.fileCount} files (+${summary.addedCount}, ~${summary.updatedCount}, -${summary.removedCount}).`
      );
    } catch (err) {
      if (err instanceof ApiAuthError) {
        clearAccessToken();
        setDriveToken(null);
        showToast('error', 'Google Drive session expired. Please reconnect to sync.');
      } else {
        showToast('error', err instanceof Error ? err.message : 'Unable to re-sync folder.');
      }
    } finally {
      setIsSyncingRoom(false);
    }
  };

  const handleTogglePin = async (file: IndexedFileRecord) => {
    if (!activeRoomId || clientPreviewMode) return;
    const nextPinned = !file.pinned;
    setFiles((prev) => prev.map((f) => (f.id === file.id ? { ...f, pinned: nextPinned } : f)));
    setSelectedFile((prev) => (prev?.id === file.id ? { ...prev, pinned: nextPinned } : prev));
    if (activeRoomId === SAMPLE_ROOM_ID) {
      setSampleFilesState((prev) =>
        prev.map((f) => (f.id === file.id ? { ...f, pinned: nextPinned } : f))
      );
      return;
    }
    try {
      await toggleFilePinned(activeRoomId, file.id, nextPinned);
    } catch (err) {
      setFiles((prev) => prev.map((f) => (f.id === file.id ? { ...f, pinned: !nextPinned } : f)));
      showToast('error', err instanceof Error ? err.message : 'Failed to update pin state.');
    }
  };

  const handleChangeStatus = async (file: IndexedFileRecord, nextStatus: ReviewStatus) => {
    if (!activeRoomId || clientPreviewMode || file.isFolder) return;
    setFiles((prev) =>
      prev.map((f) => (f.id === file.id ? { ...f, reviewStatus: nextStatus } : f))
    );
    setSelectedFile((prev) =>
      prev?.id === file.id ? { ...prev, reviewStatus: nextStatus } : prev
    );
    if (activeRoomId === SAMPLE_ROOM_ID) {
      setSampleFilesState((prev) =>
        prev.map((f) => (f.id === file.id ? { ...f, reviewStatus: nextStatus } : f))
      );
      showToast('success', `Marked "${file.name}" as ${REVIEW_STATUS_META[nextStatus].label}.`);
      return;
    }
    try {
      await updateFileReviewStatus(activeRoomId, file.id, nextStatus);
      showToast('success', `Marked "${file.name}" as ${REVIEW_STATUS_META[nextStatus].label}.`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to update status.');
      if (user) void loadRoomContents(user.uid, activeRoomId);
    }
  };

  const handleChangeCategory = async (file: IndexedFileRecord, nextCategory: FileCategory) => {
    if (!activeRoomId || clientPreviewMode || file.category === nextCategory) return;

    const updatedFiles = files.map((f) =>
      f.id === file.id ? { ...f, category: nextCategory } : f
    );
    const nextCounts = createEmptyCategoryCounts();
    for (const item of updatedFiles) {
      if (!item.isFolder) nextCounts[item.category]++;
    }

    setFiles(updatedFiles);
    setSelectedFile((prev) => (prev?.id === file.id ? { ...prev, category: nextCategory } : prev));
    setRooms((prev) =>
      prev.map((r) => (r.id === activeRoomId ? { ...r, categoryCounts: nextCounts } : r))
    );

    if (activeRoomId === SAMPLE_ROOM_ID) {
      setSampleFilesState(updatedFiles);
      showToast('success', `Moved "${file.name}" to ${CATEGORY_META[nextCategory].label}.`);
      return;
    }

    try {
      await updateFileCategory(activeRoomId, file.id, nextCategory, nextCounts);
      showToast('success', `Moved "${file.name}" to ${CATEGORY_META[nextCategory].label}.`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to update category.');
      if (user) void loadRoomContents(user.uid, activeRoomId);
    }
  };

  const handleSaveRoomMeta = async (branding: RoomBrandingUpdate) => {
    if (!activeRoomId) return;
    if (activeRoomId === SAMPLE_ROOM_ID) {
      setRooms((prev) =>
        prev.map((r) =>
          r.id === activeRoomId
            ? {
                ...r,
                customTitle: branding.customTitle,
                clientName: branding.clientName,
                description: branding.description,
                accentColor: branding.accentColor,
                logoUrl: branding.logoUrl,
              }
            : r
        )
      );
      setBrokenLogos((prev) => ({ ...prev, [activeRoomId]: false }));
      showToast('success', 'Sample room branding updated for this session.');
      return;
    }
    try {
      await updateDealRoomMeta(activeRoomId, branding);
      setRooms((prev) =>
        prev.map((r) =>
          r.id === activeRoomId
            ? {
                ...r,
                customTitle: branding.customTitle,
                clientName: branding.clientName,
                description: branding.description,
                accentColor: branding.accentColor,
                logoUrl: branding.logoUrl,
              }
            : r
        )
      );
      setBrokenLogos((prev) => ({ ...prev, [activeRoomId]: false }));
      showToast('success', 'Room settings saved.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to save settings.');
      throw err;
    }
  };

  const handleDeleteRoom = async () => {
    if (!user || !activeRoom) return;
    setDeletingRoom(true);
    try {
      await deleteDealRoomIndex(user.uid, activeRoom.id);
      setDeleteConfirmOpen(false);
      setSettingsOpen(false);
      showToast('success', `Removed "${activeRoom.folderName}" from FolioRoom.`);
      await loadRooms(user.uid);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to remove deal room.');
    } finally {
      setDeletingRoom(false);
    }
  };

  const folderMap = useMemo(() => {
    const map = new Map<string, IndexedFileRecord>();
    for (const f of files) {
      if (f.isFolder) map.set(f.id, f);
    }
    return map;
  }, [files]);

  const folderBreadcrumbs = useMemo(() => {
    if (!currentFolderId || !activeRoom) return [];
    const trail: IndexedFileRecord[] = [];
    let cursor: string | undefined = currentFolderId;
    const guard = new Set<string>();
    while (cursor && cursor !== activeRoom.folderId && !guard.has(cursor)) {
      guard.add(cursor);
      const node = folderMap.get(cursor);
      if (!node) break;
      trail.unshift(node);
      cursor = node.parentFolderId;
    }
    return trail;
  }, [currentFolderId, activeRoom, folderMap]);

  const pinnedCount = useMemo(() => files.filter((f) => !f.isFolder && f.pinned).length, [files]);

  const recentFiles = useMemo(() => {
    return [...files]
      .filter((f) => !f.isFolder)
      .sort((a, b) => {
        const aMs = a.modifiedTime ? new Date(a.modifiedTime).getTime() : 0;
        const bMs = b.modifiedTime ? new Date(b.modifiedTime).getTime() : 0;
        return bMs - aMs;
      })
      .slice(0, 6);
  }, [files]);

  const visibleItems = useMemo(() => {
    if (viewFilter === 'home' || viewFilter === 'history') return [];
    const q = searchQuery.trim().toLowerCase();
    const isFilteringFlat =
      q.length > 0 || viewFilter === 'pinned' || viewFilter !== 'all' || statusFilter !== 'all';

    let list = files.filter((f) => {
      if (viewFilter === 'pinned') {
        if (f.isFolder || !f.pinned) return false;
      } else if (viewFilter !== 'all') {
        if (f.isFolder || f.category !== viewFilter) return false;
      }

      if (statusFilter !== 'all') {
        if (f.isFolder || resolveReviewStatus(f) !== statusFilter) return false;
      }

      if (!isFilteringFlat && activeRoom) {
        const targetParent = currentFolderId || activeRoom.folderId;
        if (f.parentFolderId !== targetParent) return false;
      }

      if (q) {
        const haystack = `${f.name} ${f.relativePath} ${f.extension} ${f.ownerDisplayName} ${CATEGORY_META[f.category].label}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    list = [...list].sort((a, b) => {
      // Keep folders grouped first when browsing directory hierarchy
      if (a.isFolder !== b.isFolder) return a.isFolder ? -1 : 1;
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'size') return b.sizeBytes - a.sizeBytes;
      if (sortBy === 'category') return a.category.localeCompare(b.category) || a.name.localeCompare(b.name);
      const aMs = a.modifiedTime ? new Date(a.modifiedTime).getTime() : 0;
      const bMs = b.modifiedTime ? new Date(b.modifiedTime).getTime() : 0;
      return bMs - aMs;
    });

    return list;
  }, [files, searchQuery, viewFilter, statusFilter, currentFolderId, activeRoom, sortBy]);

  const handleOpenItem = (item: IndexedFileRecord) => {
    if (item.isFolder) {
      setViewFilter('all');
      setSearchQuery('');
      setCurrentFolderId(item.id);
    } else {
      setSelectedFile(item);
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-[#F6F7F9] flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <Loader2 className="w-4 h-4 animate-spin text-slate-500" />
          <span>Loading FolioRoom...</span>
        </div>
      </div>
    );
  }

  if (!user && !isDemoMode) {
    return (
      <SignedOutScreen
        onSignIn={handleSignIn}
        onLoadSample={handleLoadSample}
        isSigningIn={isLoggingIn}
        notice={authNotice}
      />
    );
  }

  const currentViewLabel =
    viewFilter === 'home'
      ? 'Home'
      : viewFilter === 'all'
      ? 'All Files'
      : viewFilter === 'pinned'
      ? 'Pinned'
      : viewFilter === 'history'
      ? 'Sync History'
      : CATEGORY_META[viewFilter].label;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 shrink-0">
        <span className="text-lg font-bold tracking-tight text-slate-900 font-display whitespace-nowrap">
          FolioRoom
        </span>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden p-1 text-slate-400 hover:text-slate-700"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {/* Primary Home Tab */}
        <nav className="space-y-0.5" aria-label="Primary navigation">
          <button
            type="button"
            onClick={() => switchTab('home')}
            className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-sm rounded-md transition-colors text-left ${
              viewFilter === 'home'
                ? 'bg-slate-900 text-white font-medium'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Home className={`w-4 h-4 shrink-0 ${viewFilter === 'home' ? 'text-white/90' : 'text-slate-400'}`} />
            <span>Home</span>
          </button>
        </nav>

        {/* Deal Rooms List */}
        <div>
          <div className="flex items-center justify-between px-2 mb-2">
            <span className="text-xs font-medium text-slate-500">Deal Rooms</span>
            {!clientPreviewMode && (
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  if (!user) {
                    void handleSignIn();
                    return;
                  }
                  setSyncModalOpen(true);
                }}
                aria-label="Connect new Google Drive folder"
                className="p-1 text-slate-500 hover:text-slate-900 rounded transition-colors"
              >
                <FolderPlus className="w-4 h-4" />
              </button>
            )}
          </div>
          {loadingRooms ? (
            <div className="px-2 space-y-2">
              {[1, 2].map((i) => (
                <div key={i} className="h-8 bg-slate-100 rounded animate-pulse" />
              ))}
            </div>
          ) : rooms.length === 0 ? (
            <p className="px-2 text-xs text-slate-500 leading-relaxed">
              No folders indexed yet. Connect a project folder to begin.
            </p>
          ) : (
            <nav className="space-y-0.5" aria-label="Deal rooms">
              {rooms.map((room) => {
                const isActive = room.id === activeRoomId;
                const roomAccent = getRoomAccent(room);
                return (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => {
                      setActiveRoomId(room.id);
                      switchTab('all');
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 text-sm rounded-md transition-colors text-left ${
                      isActive && viewFilter !== 'home'
                        ? 'bg-slate-100 text-slate-900 font-medium'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Folder
                        className={`w-4 h-4 shrink-0 ${
                          isActive && viewFilter !== 'home' ? roomAccent.textClass : 'text-slate-400'
                        }`}
                      />
                      <span className="truncate">{getRoomDisplayName(room)}</span>
                    </span>
                    <span
                      className={`text-xs font-mono tabular-nums shrink-0 ${
                        isActive && viewFilter !== 'home' ? 'text-slate-600' : 'text-slate-400'
                      }`}
                    >
                      {room.fileCount}
                    </span>
                  </button>
                );
              })}
            </nav>
          )}
        </div>

        {/* Categories Navigation */}
        {activeRoom && (
          <div>
            <p className="px-2 mb-2 text-xs font-medium text-slate-500">Categories</p>
            <nav className="space-y-0.5" aria-label="File categories">
              <button
                type="button"
                onClick={() => switchTab('all')}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 text-sm rounded-md transition-colors ${
                  viewFilter === 'all'
                    ? 'bg-slate-100 text-slate-900 font-medium'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span>All Files</span>
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {activeRoom.fileCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => switchTab('pinned')}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 text-sm rounded-md transition-colors ${
                  viewFilter === 'pinned'
                    ? 'bg-slate-100 text-slate-900 font-medium'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <Pin className="w-3.5 h-3.5 text-slate-400" />
                  Pinned
                </span>
                <span className="text-xs font-mono tabular-nums text-slate-400">{pinnedCount}</span>
              </button>

              {CATEGORY_ORDER.map((cat) => {
                const count = activeRoom.categoryCounts?.[cat] ?? 0;
                const isSelected = viewFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => switchTab(cat)}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 text-sm rounded-md transition-colors ${
                      isSelected
                        ? 'bg-slate-100 text-slate-900 font-medium'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <span>{CATEGORY_META[cat].label}</span>
                    <span className="text-xs font-mono tabular-nums text-slate-400">{count}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        )}

        {/* Workspace Utilities */}
        {activeRoom && !clientPreviewMode && (
          <div className="pt-4 border-t border-slate-200 space-y-0.5">
            <button
              type="button"
              onClick={() => switchTab('history')}
              className={`w-full flex items-center gap-2 px-2.5 py-1.5 text-sm rounded-md transition-colors ${
                viewFilter === 'history'
                  ? 'bg-slate-100 text-slate-900 font-medium'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <History className="w-4 h-4 text-slate-400" />
              Sync History
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileNavOpen(false);
                setSettingsOpen(true);
              }}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 text-sm rounded-md text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
            >
              <Settings className="w-4 h-4 text-slate-400" />
              Room Settings
            </button>
          </div>
        )}
      </div>

      {/* Account Footer */}
      {!clientPreviewMode && (
        <div className="p-4 border-t border-slate-200 space-y-3 shrink-0 bg-slate-50/70">
          {user && !driveToken && (
            <button
              type="button"
              onClick={() => void handleReconnectDrive()}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-md hover:bg-amber-100 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reconnect Google Drive
            </button>
          )}

          {!user ? (
            <div className="space-y-2.5">
              <div>
                <p className="text-xs font-medium text-slate-900">Sample Workspace</p>
                <p className="text-[11px] text-slate-500">Exploring mock data</p>
              </div>
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                Sign in with Google
              </button>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                Exit Sample Mode
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-900 truncate">
                  {user.displayName || user.email || 'Google Account'}
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  {user.email && user.displayName ? `${user.email} · ` : ''}
                  {driveToken ? 'Drive connected' : 'Index read-only'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F7F9] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close menu"
            className="absolute inset-0 bg-slate-950/40"
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb on left, max 2 actions on right */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded-md"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              {viewFilter === 'home' ? (
                <>
                  <span className="text-slate-500 hidden sm:inline whitespace-nowrap">FolioRoom</span>
                  <span className="text-slate-300 hidden sm:inline" aria-hidden="true">/</span>
                  <span className="font-semibold text-slate-900 whitespace-nowrap">Home</span>
                </>
              ) : (
                <>
                  <span className="text-slate-500 hidden sm:inline whitespace-nowrap">Deal Rooms</span>
                  {activeRoom ? (
                    <>
                      <span className="text-slate-300 hidden sm:inline" aria-hidden="true">/</span>
                      <span className="font-semibold text-slate-900 truncate max-w-[200px] sm:max-w-[280px]">
                        {getRoomDisplayName(activeRoom)}
                      </span>
                      <span className="text-slate-300 hidden md:inline" aria-hidden="true">/</span>
                      <span className="text-slate-600 hidden md:inline whitespace-nowrap">
                        {currentViewLabel}
                      </span>
                    </>
                  ) : (
                    <span className="font-semibold text-slate-900 whitespace-nowrap">
                      {currentViewLabel}
                    </span>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleClientPreview}
              aria-pressed={clientPreviewMode}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 min-h-[36px] text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                clientPreviewMode
                  ? 'bg-blue-700 text-white border-blue-700 hover:bg-blue-800'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {clientPreviewMode ? (
                <>
                  <EyeOff className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Exit Preview</span>
                  <span className="sm:hidden">Exit</span>
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Client Preview</span>
                  <span className="md:hidden">Preview</span>
                </>
              )}
            </button>

            {!clientPreviewMode && activeRoom && activeRoom.id !== SAMPLE_ROOM_ID && (
              <button
                type="button"
                onClick={() => void handleQuickResync()}
                disabled={isSyncingRoom}
                aria-label="Sync now"
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 min-h-[36px] text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncingRoom ? 'animate-spin' : ''}`} />
                <span className="hidden md:inline">{isSyncingRoom ? 'Syncing...' : 'Sync Now'}</span>
              </button>
            )}

            {!clientPreviewMode && (
              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    void handleSignIn();
                    return;
                  }
                  setSyncModalOpen(true);
                }}
                aria-label={user ? 'Connect Google Drive folder' : 'Sign in with Google'}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 min-h-[36px] text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{user ? 'Connect Folder' : 'Sign In'}</span>
              </button>
            )}

            {!clientPreviewMode && user && (
              <button
                type="button"
                onClick={() => void handleLogout()}
                aria-label="Sign out"
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 min-h-[36px] text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Sign out</span>
              </button>
            )}
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="flex-1 px-4 sm:px-8 py-5 sm:py-6 max-w-[1440px] w-full mx-auto space-y-6">
          {!clientPreviewMode && user && !driveToken && rooms.some((r) => r.id !== SAMPLE_ROOM_ID) && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-900">
              <span>
                Viewing your saved database index. Reconnect Google Drive to run live folder syncs and load document previews.
              </span>
              <button
                type="button"
                onClick={() => void handleReconnectDrive()}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-amber-900 rounded-md hover:bg-amber-800 transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Reconnect Drive
              </button>
            </div>
          )}

          {!clientPreviewMode && viewFilter !== 'home' && (
            <TabInstructions
              activeTab={viewFilter}
              hasDriveToken={Boolean(driveToken)}
              hasRooms={rooms.length > 0}
              expanded={instructionsExpanded}
              onToggleExpanded={() => setInstructionsExpanded((prev) => !prev)}
              onConnectFolder={() => {
                if (!user) {
                  void handleSignIn();
                  return;
                }
                setSyncModalOpen(true);
              }}
              onReconnectDrive={() => void handleReconnectDrive()}
            />
          )}

          {viewFilter === 'home' ? (
            <HomeView
              userName={user?.displayName?.split(' ')[0] || 'there'}
              rooms={rooms}
              activeRoom={activeRoom}
              recentFiles={recentFiles}
              loadingRooms={loadingRooms}
              driveConnected={Boolean(driveToken)}
              isDemoMode={isDemoMode || activeRoom?.id === SAMPLE_ROOM_ID}
              clientPreviewMode={clientPreviewMode}
              hasSampleLoaded={rooms.some((r) => r.id === SAMPLE_ROOM_ID)}
              isSyncingRoom={isSyncingRoom}
              onConnectFolder={() => {
                if (!user) {
                  void handleSignIn();
                  return;
                }
                setSyncModalOpen(true);
              }}
              onLoadSample={handleLoadSample}
              onReconnectDrive={() => void handleReconnectDrive()}
              onSelectRoom={(roomId) => setActiveRoomId(roomId)}
              onOpenAllFiles={() => switchTab('all')}
              onOpenHistory={() => switchTab('history')}
              onOpenFile={handleOpenItem}
              onQuickSync={() => void handleQuickResync()}
            />
          ) : loadingRooms && rooms.length === 0 ? (
            <div className="space-y-4">
              <div className="h-24 bg-white border border-slate-200 rounded-lg animate-pulse" />
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-48 bg-white border border-slate-200 rounded-lg animate-pulse" />
                ))}
              </div>
            </div>
          ) : !activeRoom ? (
            <div className="bg-white border border-slate-200 rounded-lg p-10 text-center space-y-4 max-w-xl mx-auto">
              <h1 className="text-lg font-semibold text-slate-900">
                No project folder connected yet
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                Follow the instructions above and connect a Google Drive folder to populate this tab with your indexed files.
              </p>
              <button
                type="button"
                onClick={() => setSyncModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors"
              >
                <FolderPlus className="w-4 h-4" />
                Connect Google Drive Folder
              </button>
            </div>
          ) : (
            <>
              {/* Deal Room Header Summary (Branded unboxed typographic strip) */}
              <section className="space-y-4">
                <div className={`h-1 w-16 rounded-full ${activeAccent.accentBarClass}`} aria-hidden="true" />
                <div className="pb-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    {activeRoom.logoUrl && !brokenLogos[activeRoom.id] && sanitizeHttpsUrl(activeRoom.logoUrl, 500) && (
                      <img
                        src={sanitizeHttpsUrl(activeRoom.logoUrl, 500)}
                        alt={`${activeRoom.clientName || getRoomDisplayName(activeRoom)} logo`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenLogos((prev) => ({ ...prev, [activeRoom.id]: true }))
                        }
                        className="w-11 h-11 rounded-md object-contain bg-white border border-slate-200 p-1 shrink-0 mt-0.5"
                      />
                    )}
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                        <span className={`font-medium ${activeAccent.textClass}`}>
                          {activeRoom.clientName || 'Client Project'}
                        </span>
                        {!clientPreviewMode && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className={activeRoom.lastSyncStatus === 'synced' ? 'text-emerald-700 font-medium' : 'text-amber-700 font-medium'}>
                              {activeRoom.lastSyncStatus === 'synced' ? 'Synced' : activeRoom.lastSyncStatus === 'syncing' ? 'Syncing' : 'Needs attention'}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          Updated {formatRelativeDate(activeRoom.lastSyncedAt)}
                        </span>
                      </div>
                      <h1 className="text-2xl font-semibold tracking-tight text-slate-900 truncate">
                        {getRoomDisplayName(activeRoom)}
                      </h1>
                      {activeRoom.description && (
                        <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
                          {activeRoom.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-5 sm:gap-6 text-sm shrink-0">
                    <div>
                      <p className="text-xs text-slate-500">Files</p>
                      <p className="font-mono font-medium text-slate-900 tabular-nums mt-0.5">
                        {activeRoom.fileCount}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Subfolders</p>
                      <p className="font-mono font-medium text-slate-900 tabular-nums mt-0.5">
                        {activeRoom.folderCount}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Total Size</p>
                      <p className="font-mono font-medium text-slate-900 tabular-nums mt-0.5">
                        {formatBytes(activeRoom.totalBytes)}
                      </p>
                    </div>
                    {files.some((f) => !f.isFolder) && (
                      <button
                        type="button"
                        onClick={() => setPresentOpen(true)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-opacity hover:opacity-90 whitespace-nowrap ${activeAccent.activeTabClass}`}
                      >
                        <Presentation className="w-3.5 h-3.5" />
                        Present Room
                      </button>
                    )}
                    {!clientPreviewMode && (
                      <button
                        type="button"
                        onClick={() => setSettingsOpen(true)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
                      >
                        <Settings className="w-3.5 h-3.5" />
                        Customize
                      </button>
                    )}
                    {sanitizeHttpsUrl(activeRoom.folderUrl, 500) && (
                      <a
                        href={sanitizeHttpsUrl(activeRoom.folderUrl, 500)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center gap-1.5 text-xs font-medium hover:underline whitespace-nowrap ${activeAccent.linkClass}`}
                      >
                        Source Folder
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              </section>

              {!clientPreviewMode && activeRoom.truncated && (
                <div className="px-4 py-2.5 rounded-md border border-amber-200 bg-amber-50 text-xs text-amber-900">
                  This folder exceeded the 500-item / 6-level sync limit. Showing the first 500 indexed items.
                </div>
              )}

              {viewFilter === 'history' ? (
                <SyncHistoryView
                  runs={syncRuns}
                  loading={loadingRuns}
                  onSyncNow={() => void handleQuickResync()}
                  isSyncing={isSyncingRoom}
                  hasDriveToken={Boolean(driveToken)}
                />
              ) : (
                <>
                  {/* Sign-Off Readiness Progress & One-Click Client Update */}
                  <ReadinessBar
                    files={files}
                    activeStatusFilter={statusFilter}
                    onChangeStatusFilter={setStatusFilter}
                    clientPreviewMode={clientPreviewMode}
                    onOpenClientUpdate={() => setClientUpdateOpen(true)}
                  />

                  {/* Flagship AI Deal-Room Brief & Smart Q&A */}
                  <DealRoomAiPanel
                    room={activeRoom}
                    files={files}
                    driveToken={driveToken}
                    isDemoMode={isDemoMode || activeRoom.id === SAMPLE_ROOM_ID}
                    onOpenFile={handleOpenItem}
                  />

                  {/* Search, Filter Tabs, Sort & Layout Toolbar */}
                  <div className="space-y-3">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="relative flex-1 max-w-md">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="search"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search files, decks, specs, or folder paths..."
                          className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                        />
                      </div>

                      <div className="flex items-center gap-2.5 w-full md:w-auto shrink-0">
                        <label htmlFor="sort-select" className="sr-only">
                          Sort files
                        </label>
                        <select
                          id="sort-select"
                          value={sortBy}
                          onChange={(e) => setSortBy(e.target.value as SortKey)}
                          className="flex-1 md:flex-none px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                        >
                          <option value="modified">Sort: Last modified</option>
                          <option value="name">Sort: Name</option>
                          <option value="size">Sort: Size</option>
                          <option value="category">Sort: Category</option>
                        </select>

                        <div className="inline-flex items-center p-0.5 bg-slate-200/70 rounded-md">
                          <button
                            type="button"
                            onClick={() => setLayoutMode('grid')}
                            aria-label="Grid view"
                            className={`p-1.5 rounded transition-colors ${
                              layoutMode === 'grid'
                                ? 'bg-white text-slate-900 shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            <LayoutGrid className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setLayoutMode('table')}
                            aria-label="Table view"
                            className={`p-1.5 rounded transition-colors ${
                              layoutMode === 'table'
                                ? 'bg-white text-slate-900 shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            <List className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Interactive Segmented Category Tabs */}
                    <div className="flex items-center gap-1 overflow-x-auto pb-1">
                      <button
                        type="button"
                        onClick={() => switchTab('all')}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                          viewFilter === 'all'
                            ? activeAccent.activeTabClass
                            : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900'
                        }`}
                      >
                        All Files
                      </button>
                      {CATEGORY_ORDER.filter((cat) => (activeRoom.categoryCounts?.[cat] ?? 0) > 0 || viewFilter === cat).map(
                        (cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => switchTab(cat)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                              viewFilter === cat
                                ? activeAccent.activeTabClass
                                : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900'
                            }`}
                          >
                            {CATEGORY_META[cat].label}{' '}
                            <span className={`font-mono tabular-nums ml-1 ${viewFilter === cat ? 'text-white/75' : 'text-slate-400'}`}>
                              {activeRoom.categoryCounts?.[cat] ?? 0}
                            </span>
                          </button>
                        )
                      )}
                    </div>

                    {/* Folder Breadcrumbs when browsing inside a subfolder */}
                    {viewFilter === 'all' && !searchQuery.trim() && currentFolderId && (
                      <div className="flex items-center gap-1.5 text-xs text-slate-600 pt-1">
                        <button
                          type="button"
                          onClick={() => setCurrentFolderId(null)}
                          className="hover:text-slate-900 font-medium"
                        >
                          {getRoomDisplayName(activeRoom)}
                        </button>
                        {folderBreadcrumbs.map((crumb, idx) => (
                          <span key={crumb.id} className="inline-flex items-center gap-1.5">
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                            <button
                              type="button"
                              onClick={() => setCurrentFolderId(crumb.id)}
                              className={
                                idx === folderBreadcrumbs.length - 1
                                  ? 'text-slate-900 font-semibold'
                                  : 'hover:text-slate-900'
                              }
                            >
                              {crumb.name}
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Indexed Files Display */}
                  {loadingFiles ? (
                    layoutMode === 'grid' ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                          <div
                            key={n}
                            className="h-52 bg-white border border-slate-200 rounded-lg animate-pulse"
                          />
                        ))}
                      </div>
                    ) : (
                      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-2.5">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <div key={n} className="h-9 bg-slate-100 rounded animate-pulse" />
                        ))}
                      </div>
                    )
                  ) : visibleItems.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-lg p-12 text-center space-y-3">
                      <p className="text-sm font-medium text-slate-900">
                        {searchQuery.trim()
                          ? `No indexed items match "${searchQuery.trim()}"`
                          : statusFilter !== 'all'
                          ? `No files marked ${REVIEW_STATUS_META[statusFilter].label} in this view`
                          : viewFilter === 'pinned'
                          ? 'No pinned files in this deal room yet'
                          : viewFilter !== 'all'
                          ? `No files categorized under ${CATEGORY_META[viewFilter].label}`
                          : 'This folder is empty'}
                      </p>
                      <p className="text-xs text-slate-500">
                        {searchQuery.trim()
                          ? 'Try a different keyword, file extension, or switch back to All Files.'
                          : clientPreviewMode || statusFilter !== 'all'
                          ? 'Try another status, category, or clear your active filters.'
                          : 'Pin important deliverables or re-sync this folder from Google Drive to pull new uploads.'}
                      </p>
                      {(searchQuery.trim() || viewFilter !== 'all' || statusFilter !== 'all' || currentFolderId) && (
                        <button
                          type="button"
                          onClick={() => {
                            setSearchQuery('');
                            setViewFilter('all');
                            setStatusFilter('all');
                            setCurrentFolderId(null);
                          }}
                          className="inline-flex items-center px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors"
                        >
                          Clear Filters
                        </button>
                      )}
                    </div>
                  ) : layoutMode === 'grid' ? (
                    <FileGrid
                      items={visibleItems}
                      clientPreviewMode={clientPreviewMode}
                      onOpenFile={handleOpenItem}
                      onTogglePin={(f) => void handleTogglePin(f)}
                      onCopied={(name) => showToast('success', `Copied link for "${name}".`)}
                    />
                  ) : (
                    <FileTable
                      items={visibleItems}
                      clientPreviewMode={clientPreviewMode}
                      onOpenFile={handleOpenItem}
                      onTogglePin={(f) => void handleTogglePin(f)}
                      onCopied={(name) => showToast('success', `Copied link for "${name}".`)}
                    />
                  )}
                </>
              )}
            </>
          )}
        </main>

        {/* Subtle Portal Footer with Privacy & Security Modal trigger */}
        <footer className="border-t border-slate-200 bg-white/70 w-full">
          <div className="px-4 sm:px-8 py-4 max-w-[1440px] w-full mx-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-slate-500">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              <span>
                Read-only Google Drive access · Session-only tokens · Metadata indexed per account
              </span>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setPrivacyModalTab('privacy')}
                className="font-medium text-slate-700 hover:text-slate-900 underline underline-offset-2 whitespace-nowrap"
              >
                Privacy &amp; Security
              </button>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setPrivacyModalTab('terms')}
                className="text-slate-600 hover:text-slate-900 hover:underline underline-offset-2 whitespace-nowrap"
              >
                Terms
              </button>
            </div>
          </div>
        </footer>
      </div>

      {/* Preview Drawer */}
      <FilePreviewDrawer
        file={selectedFile}
        driveToken={driveToken}
        isDemoMode={isDemoMode || activeRoom?.id === SAMPLE_ROOM_ID}
        clientPreviewMode={clientPreviewMode}
        onClose={() => setSelectedFile(null)}
        onTogglePin={(f) => void handleTogglePin(f)}
        onChangeCategory={(f, cat) => void handleChangeCategory(f, cat)}
        onChangeStatus={(f, st) => void handleChangeStatus(f, st)}
        onRequestReconnect={handleReconnectDrive}
        onCopied={(name) => showToast('success', `Copied link for "${name}".`)}
      />

      {/* Connect / Sync Folder Modal */}
      <SyncFolderModal
        open={syncModalOpen}
        driveToken={driveToken}
        onClose={() => setSyncModalOpen(false)}
        onRequestReconnect={handleReconnectDrive}
        onSync={handleSyncFromModal}
      />

      {/* Room Settings & Custom Branding Modal */}
      <RoomSettingsModal
        open={settingsOpen}
        room={activeRoom}
        isSampleRoom={activeRoom?.id === SAMPLE_ROOM_ID}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveRoomMeta}
        onRequestDelete={() => setDeleteConfirmOpen(true)}
      />

      {/* Privacy Policy, Security & Terms Modal */}
      <PrivacySecurityModal
        open={privacyModalTab !== null}
        initialTab={privacyModalTab ?? 'privacy'}
        onClose={() => setPrivacyModalTab(null)}
      />

      {/* Client Update Email Composer Modal */}
      <ClientUpdateModal
        open={clientUpdateOpen}
        room={activeRoom}
        files={files}
        driveToken={driveToken}
        isDemoMode={isDemoMode || activeRoom?.id === SAMPLE_ROOM_ID}
        onClose={() => setClientUpdateOpen(false)}
        onCopied={(label) => showToast('success', `Copied ${label} to clipboard.`)}
      />

      {/* Full-Screen Guided Walkthrough Presentation Mode */}
      <PresentRoomModal
        open={presentOpen}
        room={activeRoom}
        files={files}
        driveToken={driveToken}
        isDemoMode={isDemoMode || activeRoom?.id === SAMPLE_ROOM_ID}
        onClose={() => setPresentOpen(false)}
        onCopied={(name) => showToast('success', `Copied link for "${name}".`)}
      />

      {/* Confirm Delete Deal Room Index */}
      <ConfirmModal
        open={deleteConfirmOpen}
        title={activeRoom ? `Remove "${getRoomDisplayName(activeRoom)}" index?` : 'Remove deal room index?'}
        description="This permanently removes the indexed metadata and sync history from FolioRoom. Your original Google Drive folder and files will not be modified or deleted."
        confirmLabel="Remove Index"
        destructive
        busy={deletingRoom}
        onCancel={() => setDeleteConfirmOpen(false)}
        onConfirm={() => void handleDeleteRoom()}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-4 left-4 right-4 sm:bottom-5 sm:left-auto sm:right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-md border shadow-lg text-sm sm:max-w-sm ${
            toast.kind === 'success'
              ? 'bg-white border-emerald-200 text-slate-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {toast.kind === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
