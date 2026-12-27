import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  deleteDoc,
  getDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  type CategoryCounts,
  type DealRoomRecord,
  type DriveFolderOption,
  type FileCategory,
  type FilePreviewResponse,
  type IndexedFileRecord,
  type ReviewStatus,
  type SyncFolderResponse,
  type SyncRunRecord,
  ID_PATTERN,
  createEmptyCategoryCounts,
  sanitizeHttpsUrl,
} from '../types/dealRoom';

export class ApiAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ApiAuthError';
  }
}

async function fetchApiJson<T>(url: string, token: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  });

  if (res.status === 401) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new ApiAuthError(body.error || 'Google Drive session expired. Please reconnect.');
  }

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || `Request failed (${res.status}).`);
  }

  return (await res.json()) as T;
}

export async function listDriveFolders(token: string, search = ''): Promise<DriveFolderOption[]> {
  const qs = search.trim() ? `?q=${encodeURIComponent(search.trim())}` : '';
  const data = await fetchApiJson<{ folders: DriveFolderOption[] }>(`/api/drive/folders${qs}`, token);
  return Array.isArray(data.folders) ? data.folders : [];
}

export async function fetchDriveFilePreview(
  token: string,
  fileId: string
): Promise<FilePreviewResponse> {
  return fetchApiJson<FilePreviewResponse>(
    `/api/drive/files/${encodeURIComponent(fileId)}/preview`,
    token
  );
}

export async function fetchDealRooms(ownerId: string): Promise<DealRoomRecord[]> {
  const path = 'dealRooms';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', ownerId),
      orderBy('lastSyncedAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as DealRoomRecord);
  } catch (err) {
    // Fallback without orderBy if composite index is still initializing
    try {
      const q = query(collection(db, path), where('ownerId', '==', ownerId), limit(50));
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as DealRoomRecord);
    } catch (innerErr) {
      handleFirestoreError(innerErr, OperationType.LIST, path);
    }
  }
}

export async function fetchRoomFiles(ownerId: string, roomId: string): Promise<IndexedFileRecord[]> {
  const path = `dealRooms/${roomId}/files`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', ownerId), limit(500));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as IndexedFileRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchSyncRuns(ownerId: string, roomId: string): Promise<SyncRunRecord[]> {
  const path = `dealRooms/${roomId}/syncRuns`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', ownerId), limit(50));
    const snap = await getDocs(q);
    const runs = snap.docs.map((d) => d.data() as SyncRunRecord);
    return runs.sort((a, b) => {
      const aTime = getTimestampMs(a.createdAt);
      const bTime = getTimestampMs(b.createdAt);
      return bTime - aTime;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

function getTimestampMs(value: unknown): number {
  if (value && typeof value === 'object' && 'toMillis' in value && typeof (value as { toMillis: () => number }).toMillis === 'function') {
    return (value as { toMillis: () => number }).toMillis();
  }
  if (typeof value === 'string') {
    const ms = new Date(value).getTime();
    return Number.isNaN(ms) ? 0 : ms;
  }
  return 0;
}

function generateRunId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `run_${Date.now()}_${rand}`;
}

export interface SyncProgressStage {
  stage: 'connecting' | 'indexing' | 'persisting' | 'complete';
  message: string;
}

export async function syncAndIndexFolder(params: {
  token: string;
  ownerId: string;
  syncedBy: string;
  folderIdentifier: string;
  clientName?: string;
  description?: string;
  onProgress?: (progress: SyncProgressStage) => void;
}): Promise<{
  roomId: string;
  folderName: string;
  addedCount: number;
  updatedCount: number;
  removedCount: number;
  fileCount: number;
  folderCount: number;
  truncated: boolean;
}> {
  const { token, ownerId, syncedBy, folderIdentifier, clientName, description, onProgress } = params;

  onProgress?.({ stage: 'connecting', message: 'Authenticating and connecting to Google Drive folder...' });

  const syncData = await fetchApiJson<SyncFolderResponse>('/api/sync/folder', token, {
    method: 'POST',
    body: JSON.stringify({
      folderUrl: folderIdentifier,
    }),
  });

  const folderId = syncData.folder.id;
  if (!ID_PATTERN.test(folderId)) {
    throw new Error('Google Drive returned an invalid folder ID.');
  }

  // Scope room document ID per user so multiple users can connect the same shared folder
  const rawCompositeId = `${ownerId}_${folderId}`;
  const scopedRoomId = rawCompositeId.length <= 128 && ID_PATTERN.test(rawCompositeId)
    ? rawCompositeId
    : `${ownerId.slice(0, 24)}_${folderId}`.slice(0, 128);

  onProgress?.({
    stage: 'indexing',
    message: `Discovered ${syncData.fileCount} files across ${syncData.folderCount} subfolders. Indexing into database...`,
  });

  // Reuse an existing room for this user (supports both scoped and legacy folderId room IDs)
  let roomId = scopedRoomId;
  let existingRoom: DealRoomRecord | null = null;
  try {
    const scopedSnap = await getDoc(doc(db, 'dealRooms', scopedRoomId));
    if (scopedSnap.exists()) {
      existingRoom = scopedSnap.data() as DealRoomRecord;
    } else {
      const legacySnap = await getDoc(doc(db, 'dealRooms', folderId));
      if (legacySnap.exists()) {
        existingRoom = legacySnap.data() as DealRoomRecord;
        roomId = folderId;
      }
    }
  } catch {
    // Doc does not exist or belongs to another user; proceed with user-scoped roomId
  }

  const roomPath = `dealRooms/${roomId}`;
  const roomRef = doc(db, 'dealRooms', roomId);

  const existingFiles = existingRoom ? await fetchRoomFiles(ownerId, roomId) : [];
  const existingById = new Map(existingFiles.map((f) => [f.id, f]));
  const incomingIds = new Set(syncData.files.map((f) => f.id));

  // Preserve user-pinned status and manual category overrides on re-sync
  const finalCategoryCounts: CategoryCounts = createEmptyCategoryCounts();
  let addedCount = 0;
  let updatedCount = 0;
  let removedCount = 0;

  type PendingOp =
    | { kind: 'set'; ref: ReturnType<typeof doc>; data: Record<string, unknown> }
    | { kind: 'update'; ref: ReturnType<typeof doc>; data: Record<string, unknown> }
    | { kind: 'delete'; ref: ReturnType<typeof doc> };

  const ops: PendingOp[] = [];

  for (const item of syncData.files) {
    if (!ID_PATTERN.test(item.id)) continue;
    const fileRef = doc(db, 'dealRooms', roomId, 'files', item.id);
    const prev = existingById.get(item.id);
    const safeCategory: FileCategory = prev ? prev.category : item.category;

    if (!item.isFolder) {
      finalCategoryCounts[safeCategory]++;
    }

    if (!prev) {
      addedCount++;
      ops.push({
        kind: 'set',
        ref: fileRef,
        data: {
          id: item.id,
          roomId,
          ownerId,
          name: item.name.slice(0, 300),
          mimeType: item.mimeType.slice(0, 200),
          category: safeCategory,
          extension: item.extension.slice(0, 24),
          sizeBytes: Math.max(0, Math.floor(item.sizeBytes)),
          parentFolderId: item.parentFolderId.slice(0, 128),
          relativePath: item.relativePath.slice(0, 500),
          webViewLink: sanitizeHttpsUrl(item.webViewLink, 600),
          thumbnailLink: sanitizeHttpsUrl(item.thumbnailLink, 1000),
          iconLink: sanitizeHttpsUrl(item.iconLink, 600),
          ownerDisplayName: item.ownerDisplayName.slice(0, 160),
          modifiedTime: item.modifiedTime.slice(0, 64),
          pinned: false,
          isFolder: item.isFolder,
          syncedAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    } else {
      const hasChanged =
        prev.name !== item.name.slice(0, 300) ||
        prev.mimeType !== item.mimeType.slice(0, 200) ||
        prev.sizeBytes !== Math.max(0, Math.floor(item.sizeBytes)) ||
        prev.relativePath !== item.relativePath.slice(0, 500) ||
        prev.modifiedTime !== item.modifiedTime.slice(0, 64) ||
        prev.parentFolderId !== item.parentFolderId.slice(0, 128) ||
        prev.webViewLink !== sanitizeHttpsUrl(item.webViewLink, 600) ||
        prev.thumbnailLink !== sanitizeHttpsUrl(item.thumbnailLink, 1000) ||
        prev.isFolder !== item.isFolder;

      if (hasChanged) {
        updatedCount++;
        ops.push({
          kind: 'update',
          ref: fileRef,
          data: {
            name: item.name.slice(0, 300),
            mimeType: item.mimeType.slice(0, 200),
            category: safeCategory,
            extension: item.extension.slice(0, 24),
            sizeBytes: Math.max(0, Math.floor(item.sizeBytes)),
            parentFolderId: item.parentFolderId.slice(0, 128),
            relativePath: item.relativePath.slice(0, 500),
            webViewLink: sanitizeHttpsUrl(item.webViewLink, 600),
            thumbnailLink: sanitizeHttpsUrl(item.thumbnailLink, 1000),
            iconLink: sanitizeHttpsUrl(item.iconLink, 600),
            ownerDisplayName: item.ownerDisplayName.slice(0, 160),
            modifiedTime: item.modifiedTime.slice(0, 64),
            isFolder: item.isFolder,
            syncedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        });
      }
    }
  }

  for (const prev of existingFiles) {
    if (!incomingIds.has(prev.id)) {
      removedCount++;
      ops.push({
        kind: 'delete',
        ref: doc(db, 'dealRooms', roomId, 'files', prev.id),
      });
    }
  }

  onProgress?.({ stage: 'persisting', message: 'Saving indexed files to database...' });

  const resolvedClientName =
    clientName !== undefined ? clientName.trim().slice(0, 120) : existingRoom?.clientName ?? '';
  const resolvedDescription =
    description !== undefined ? description.trim().slice(0, 500) : existingRoom?.description ?? '';

  const runId = generateRunId();
  const runRef = doc(db, 'dealRooms', roomId, 'syncRuns', runId);

  const firstBatchOps = ops.slice(0, 350);
  const remainingOps = ops.slice(350);

  try {
    const firstBatch = writeBatch(db);

    if (!existingRoom) {
      firstBatch.set(roomRef, {
        id: roomId,
        ownerId,
        folderId,
        folderName: syncData.folder.name.slice(0, 200),
        folderUrl: sanitizeHttpsUrl(syncData.folder.webViewLink, 500),
        clientName: resolvedClientName,
        description: resolvedDescription,
        fileCount: syncData.fileCount,
        folderCount: syncData.folderCount,
        totalBytes: syncData.totalBytes,
        truncated: syncData.truncated,
        categoryCounts: finalCategoryCounts,
        lastSyncStatus: 'synced',
        lastSyncDurationMs: Math.min(600000, Math.max(1, syncData.durationMs)),
        lastSyncedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      firstBatch.update(roomRef, {
        folderName: syncData.folder.name.slice(0, 200),
        folderUrl: sanitizeHttpsUrl(syncData.folder.webViewLink, 500),
        clientName: resolvedClientName,
        description: resolvedDescription,
        fileCount: syncData.fileCount,
        folderCount: syncData.folderCount,
        totalBytes: syncData.totalBytes,
        truncated: syncData.truncated,
        categoryCounts: finalCategoryCounts,
        lastSyncStatus: 'synced',
        lastSyncDurationMs: Math.min(600000, Math.max(1, syncData.durationMs)),
        lastSyncedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const op of firstBatchOps) {
      if (op.kind === 'set') firstBatch.set(op.ref, op.data);
      else if (op.kind === 'update') firstBatch.update(op.ref, op.data);
      else firstBatch.delete(op.ref);
    }

    firstBatch.set(runRef, {
      id: runId,
      roomId,
      ownerId,
      status: 'completed',
      filesIndexed: syncData.fileCount,
      addedCount,
      updatedCount,
      removedCount,
      durationMs: Math.min(600000, Math.max(1, syncData.durationMs)),
      errorMessage: '',
      syncedBy: (syncedBy || 'Workspace Member').slice(0, 160),
      createdAt: serverTimestamp(),
    });

    await firstBatch.commit();

    // Commit remaining chunks sequentially (parent room already exists)
    for (let i = 0; i < remainingOps.length; i += 380) {
      const chunk = remainingOps.slice(i, i + 380);
      const batch = writeBatch(db);
      for (const op of chunk) {
        if (op.kind === 'set') batch.set(op.ref, op.data);
        else if (op.kind === 'update') batch.update(op.ref, op.data);
        else batch.delete(op.ref);
      }
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, roomPath);
  }

  onProgress?.({ stage: 'complete', message: 'Deal room index updated.' });

  return {
    roomId,
    folderName: syncData.folder.name,
    addedCount,
    updatedCount,
    removedCount,
    fileCount: syncData.fileCount,
    folderCount: syncData.folderCount,
    truncated: syncData.truncated,
  };
}

export async function toggleFilePinned(
  roomId: string,
  fileId: string,
  nextPinned: boolean
): Promise<void> {
  const path = `dealRooms/${roomId}/files/${fileId}`;
  try {
    await updateDoc(doc(db, 'dealRooms', roomId, 'files', fileId), {
      pinned: nextPinned,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateFileReviewStatus(
  roomId: string,
  fileId: string,
  reviewStatus: ReviewStatus
): Promise<void> {
  const path = `dealRooms/${roomId}/files/${fileId}`;
  try {
    await updateDoc(doc(db, 'dealRooms', roomId, 'files', fileId), {
      reviewStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateFileCategory(
  roomId: string,
  fileId: string,
  nextCategory: FileCategory,
  nextCounts: CategoryCounts
): Promise<void> {
  const path = `dealRooms/${roomId}/files/${fileId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'dealRooms', roomId, 'files', fileId), {
      category: nextCategory,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'dealRooms', roomId), {
      categoryCounts: nextCounts,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateDealRoomMeta(
  roomId: string,
  branding: {
    customTitle: string;
    clientName: string;
    description: string;
    accentColor: string;
    logoUrl: string;
  }
): Promise<void> {
  const path = `dealRooms/${roomId}`;
  const safeLogoUrl = branding.logoUrl.trim() ? sanitizeHttpsUrl(branding.logoUrl, 500) : '';
  if (branding.logoUrl.trim() && !safeLogoUrl) {
    throw new Error('Logo URL must be a valid https:// link.');
  }
  try {
    await updateDoc(doc(db, 'dealRooms', roomId), {
      customTitle: branding.customTitle.trim().slice(0, 120),
      clientName: branding.clientName.trim().slice(0, 120),
      description: branding.description.trim().slice(0, 500),
      accentColor: branding.accentColor,
      logoUrl: safeLogoUrl,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteDealRoomIndex(ownerId: string, roomId: string): Promise<void> {
  const path = `dealRooms/${roomId}`;
  try {
    const [filesSnap, runsSnap] = await Promise.all([
      getDocs(query(collection(db, 'dealRooms', roomId, 'files'), where('ownerId', '==', ownerId), limit(500))),
      getDocs(query(collection(db, 'dealRooms', roomId, 'syncRuns'), where('ownerId', '==', ownerId), limit(100))),
    ]);

    const refs = [...filesSnap.docs.map((d) => d.ref), ...runsSnap.docs.map((d) => d.ref)];
    for (let i = 0; i < refs.length; i += 380) {
      const batch = writeBatch(db);
      for (const ref of refs.slice(i, i + 380)) {
        batch.delete(ref);
      }
      await batch.commit();
    }
    await deleteDoc(doc(db, 'dealRooms', roomId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
