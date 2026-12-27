export type FileCategory =
  | 'deliverable'
  | 'deck'
  | 'spec'
  | 'contract'
  | 'spreadsheet'
  | 'media'
  | 'other';

export type ReviewStatus = 'approved' | 'in_review' | 'draft';

export interface CategoryCounts {
  deliverable: number;
  deck: number;
  spec: number;
  contract: number;
  spreadsheet: number;
  media: number;
  other: number;
}

export type RoomAccentColor =
  | 'slate'
  | 'blue'
  | 'indigo'
  | 'emerald'
  | 'teal'
  | 'amber'
  | 'rose';

export interface DealRoomRecord {
  id: string;
  ownerId: string;
  folderId: string;
  folderName: string;
  folderUrl: string;
  customTitle?: string;
  clientName: string;
  description: string;
  accentColor?: RoomAccentColor;
  logoUrl?: string;
  fileCount: number;
  folderCount: number;
  totalBytes: number;
  truncated: boolean;
  categoryCounts: CategoryCounts;
  lastSyncStatus: 'synced' | 'syncing' | 'error';
  lastSyncDurationMs: number;
  lastSyncedAt: unknown;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface IndexedFileRecord {
  id: string;
  roomId: string;
  ownerId: string;
  name: string;
  mimeType: string;
  category: FileCategory;
  extension: string;
  sizeBytes: number;
  parentFolderId: string;
  relativePath: string;
  webViewLink: string;
  thumbnailLink: string;
  iconLink: string;
  ownerDisplayName: string;
  modifiedTime: string;
  pinned: boolean;
  isFolder: boolean;
  reviewStatus?: ReviewStatus;
  syncedAt: unknown;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface SyncRunRecord {
  id: string;
  roomId: string;
  ownerId: string;
  status: 'completed' | 'failed';
  filesIndexed: number;
  addedCount: number;
  updatedCount: number;
  removedCount: number;
  durationMs: number;
  errorMessage: string;
  syncedBy: string;
  createdAt: unknown;
}

export interface DriveFolderOption {
  id: string;
  name: string;
  modifiedTime: string;
  webViewLink: string;
  ownerDisplayName: string;
  driveId?: string;
}

export interface SyncedFilePayload {
  id: string;
  name: string;
  mimeType: string;
  category: FileCategory;
  extension: string;
  sizeBytes: number;
  parentFolderId: string;
  relativePath: string;
  webViewLink: string;
  thumbnailLink: string;
  iconLink: string;
  ownerDisplayName: string;
  modifiedTime: string;
  isFolder: boolean;
}

export interface SyncFolderResponse {
  folder: {
    id: string;
    name: string;
    webViewLink: string;
  };
  files: SyncedFilePayload[];
  fileCount: number;
  folderCount: number;
  totalBytes: number;
  categoryCounts: CategoryCounts;
  truncated: boolean;
  durationMs: number;
}

export interface FilePreviewResponse {
  id: string;
  name: string;
  mimeType: string;
  kind: 'text' | 'table' | 'image' | 'unsupported';
  text?: string;
  rows?: string[][];
  thumbnailLink?: string;
  webViewLink?: string;
  note?: string;
}

export interface AiBriefBullet {
  heading: string;
  detail: string;
  citedFileIds: string[];
}

export interface AiDealRoomBrief {
  headline: string;
  projectScope: AiBriefBullet;
  keyDeliverablesReady: AiBriefBullet;
  pendingItems: AiBriefBullet;
  generatedAt: string;
  analyzedFileCount: number;
  analyzedExcerptCount: number;
}

export interface AiQaResponse {
  question: string;
  answer: string;
  citedFileIds: string[];
  followUpSuggestions: string[];
  generatedAt: string;
}

export type ClientUpdateTone = 'executive' | 'friendly' | 'action_needed';

export interface AiClientUpdateResponse {
  subject: string;
  body: string;
  tone: ClientUpdateTone;
  generatedAt: string;
}

export const CATEGORY_META: Record<
  FileCategory,
  { label: string; shortLabel: string; description: string; tintBg: string; tintText: string }
> = {
  deliverable: {
    label: 'Deliverables',
    shortLabel: 'Deliverable',
    description: 'Final milestones, handoffs, reports, and client-ready packages',
    tintBg: 'bg-blue-50',
    tintText: 'text-blue-700',
  },
  deck: {
    label: 'Decks',
    shortLabel: 'Deck',
    description: 'Presentations, pitch decks, review slides, and workshops',
    tintBg: 'bg-amber-50',
    tintText: 'text-amber-700',
  },
  spec: {
    label: 'Specs',
    shortLabel: 'Spec',
    description: 'Technical requirements, PRDs, architecture docs, and design briefs',
    tintBg: 'bg-slate-100',
    tintText: 'text-slate-700',
  },
  contract: {
    label: 'Contracts',
    shortLabel: 'Contract',
    description: 'Agreements, SOWs, MSAs, NDAs, and commercial proposals',
    tintBg: 'bg-emerald-50',
    tintText: 'text-emerald-700',
  },
  spreadsheet: {
    label: 'Spreadsheets',
    shortLabel: 'Sheet',
    description: 'Budgets, timelines, forecasts, and structured trackers',
    tintBg: 'bg-teal-50',
    tintText: 'text-teal-700',
  },
  media: {
    label: 'Media',
    shortLabel: 'Media',
    description: 'Images, brand assets, video walkthroughs, and audio files',
    tintBg: 'bg-indigo-50',
    tintText: 'text-indigo-700',
  },
  other: {
    label: 'Other',
    shortLabel: 'File',
    description: 'Supporting resources and miscellaneous project files',
    tintBg: 'bg-zinc-100',
    tintText: 'text-zinc-600',
  },
};

export const CATEGORY_ORDER: FileCategory[] = [
  'deliverable',
  'deck',
  'spec',
  'contract',
  'spreadsheet',
  'media',
  'other',
];

export const ID_PATTERN = /^[a-zA-Z0-9_-]{3,128}$/;

export const ROOM_ACCENT_ORDER: RoomAccentColor[] = [
  'slate',
  'blue',
  'indigo',
  'emerald',
  'teal',
  'amber',
  'rose',
];

export const ROOM_ACCENT_META: Record<
  RoomAccentColor,
  {
    label: string;
    swatchClass: string;
    activeTabClass: string;
    accentBarClass: string;
    textClass: string;
    linkClass: string;
    softBgClass: string;
    borderClass: string;
  }
> = {
  slate: {
    label: 'Slate',
    swatchClass: 'bg-slate-800',
    activeTabClass: 'bg-slate-900 text-white',
    accentBarClass: 'bg-slate-800',
    textClass: 'text-slate-700',
    linkClass: 'text-slate-800 hover:text-slate-950',
    softBgClass: 'bg-slate-100',
    borderClass: 'border-slate-900',
  },
  blue: {
    label: 'Cobalt',
    swatchClass: 'bg-blue-700',
    activeTabClass: 'bg-blue-700 text-white',
    accentBarClass: 'bg-blue-700',
    textClass: 'text-blue-700',
    linkClass: 'text-blue-700 hover:text-blue-900',
    softBgClass: 'bg-blue-50',
    borderClass: 'border-blue-700',
  },
  indigo: {
    label: 'Indigo',
    swatchClass: 'bg-indigo-700',
    activeTabClass: 'bg-indigo-700 text-white',
    accentBarClass: 'bg-indigo-700',
    textClass: 'text-indigo-700',
    linkClass: 'text-indigo-700 hover:text-indigo-900',
    softBgClass: 'bg-indigo-50',
    borderClass: 'border-indigo-700',
  },
  emerald: {
    label: 'Emerald',
    swatchClass: 'bg-emerald-700',
    activeTabClass: 'bg-emerald-700 text-white',
    accentBarClass: 'bg-emerald-700',
    textClass: 'text-emerald-700',
    linkClass: 'text-emerald-700 hover:text-emerald-900',
    softBgClass: 'bg-emerald-50',
    borderClass: 'border-emerald-700',
  },
  teal: {
    label: 'Teal',
    swatchClass: 'bg-teal-700',
    activeTabClass: 'bg-teal-700 text-white',
    accentBarClass: 'bg-teal-700',
    textClass: 'text-teal-700',
    linkClass: 'text-teal-700 hover:text-teal-900',
    softBgClass: 'bg-teal-50',
    borderClass: 'border-teal-700',
  },
  amber: {
    label: 'Amber',
    swatchClass: 'bg-amber-700',
    activeTabClass: 'bg-amber-700 text-white',
    accentBarClass: 'bg-amber-700',
    textClass: 'text-amber-700',
    linkClass: 'text-amber-700 hover:text-amber-900',
    softBgClass: 'bg-amber-50',
    borderClass: 'border-amber-700',
  },
  rose: {
    label: 'Rose',
    swatchClass: 'bg-rose-700',
    activeTabClass: 'bg-rose-700 text-white',
    accentBarClass: 'bg-rose-700',
    textClass: 'text-rose-700',
    linkClass: 'text-rose-700 hover:text-rose-900',
    softBgClass: 'bg-rose-50',
    borderClass: 'border-rose-700',
  },
};

export function resolveRoomAccent(room?: Pick<DealRoomRecord, 'accentColor'> | null): RoomAccentColor {
  const color = room?.accentColor;
  if (color && ROOM_ACCENT_ORDER.includes(color)) return color;
  return 'slate';
}

export function getRoomAccent(room?: Pick<DealRoomRecord, 'accentColor'> | null) {
  return ROOM_ACCENT_META[resolveRoomAccent(room)];
}

export function getRoomDisplayName(room: Pick<DealRoomRecord, 'customTitle' | 'folderName'>): string {
  const custom = room.customTitle?.trim();
  return custom && custom.length > 0 ? custom : room.folderName;
}

export const REVIEW_STATUS_ORDER: ReviewStatus[] = ['approved', 'in_review', 'draft'];

export const REVIEW_STATUS_META: Record<
  ReviewStatus,
  { label: string; badgeClass: string; textClass: string }
> = {
  approved: {
    label: 'Approved',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    textClass: 'text-emerald-700',
  },
  in_review: {
    label: 'In Review',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    textClass: 'text-amber-700',
  },
  draft: {
    label: 'Draft',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    textClass: 'text-slate-600',
  },
};

export function resolveReviewStatus(file: Pick<IndexedFileRecord, 'reviewStatus'>): ReviewStatus {
  if (file.reviewStatus === 'approved' || file.reviewStatus === 'in_review' || file.reviewStatus === 'draft') {
    return file.reviewStatus;
  }
  return 'draft';
}

export async function copyLinkToClipboard(url: string): Promise<boolean> {
  if (!url) return false;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(url);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = url;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function createEmptyCategoryCounts(): CategoryCounts {
  return {
    deliverable: 0,
    deck: 0,
    spec: 0,
    contract: 0,
    spreadsheet: 0,
    media: 0,
    other: 0,
  };
}

export function sanitizeHttpsUrl(raw?: string | null, maxLen = 600): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, maxLen);
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString().slice(0, maxLen);
    }
    return '';
  } catch {
    return '';
  }
}

export function extractDriveFolderId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (ID_PATTERN.test(trimmed)) return trimmed;

  try {
    const parsed = new URL(trimmed);
    if (!parsed.hostname.endsWith('google.com')) return null;
    const match = parsed.pathname.match(/\/folders\/([a-zA-Z0-9_-]{3,128})/);
    if (match?.[1]) return match[1];
    const queryId = parsed.searchParams.get('id');
    if (queryId && ID_PATTERN.test(queryId)) return queryId;
  } catch {
    return null;
  }
  return null;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, idx);
  return `${value >= 10 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}

export function formatMimeLabel(mimeType: string, extension: string, isFolder: boolean): string {
  if (isFolder) return 'Folder';
  if (mimeType === 'application/vnd.google-apps.document') return 'Google Doc';
  if (mimeType === 'application/vnd.google-apps.presentation') return 'Google Slides';
  if (mimeType === 'application/vnd.google-apps.spreadsheet') return 'Google Sheet';
  if (mimeType === 'application/vnd.google-apps.drawing') return 'Google Drawing';
  if (mimeType === 'application/vnd.google-apps.form') return 'Google Form';
  if (mimeType === 'application/pdf') return 'PDF';
  if (extension) return extension.toUpperCase();
  const tail = mimeType.split('/')[1] ?? 'file';
  return tail.slice(0, 12).toUpperCase();
}

export function formatRelativeDate(value: unknown): string {
  let date: Date | null = null;
  if (value instanceof Date) {
    date = value;
  } else if (typeof value === 'string' && value.length > 0) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  } else if (value && typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    date = (value as { toDate: () => Date }).toDate();
  }
  if (!date) return '—';

  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatAbsoluteDate(value: unknown): string {
  let date: Date | null = null;
  if (value instanceof Date) {
    date = value;
  } else if (typeof value === 'string' && value.length > 0) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  } else if (value && typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    date = (value as { toDate: () => Date }).toDate();
  }
  if (!date) return '—';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
