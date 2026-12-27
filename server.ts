import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { GoogleGenAI } from '@google/genai';
import {
  type AiClientUpdateResponse,
  type AiDealRoomBrief,
  type AiQaResponse,
  type CategoryCounts,
  type DriveFolderOption,
  type FileCategory,
  type FilePreviewResponse,
  type SyncedFilePayload,
  type SyncFolderResponse,
  ID_PATTERN,
  createEmptyCategoryCounts,
  extractDriveFolderId,
  sanitizeHttpsUrl,
} from './src/types/dealRoom.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const MAX_SYNC_DEPTH = 6;
const MAX_SYNC_ITEMS = 500;
const MAX_FOLDERS_VISITED = 60;
const MAX_PREVIEW_CHARS = 24000;
const MAX_CSV_ROWS = 40;
const MAX_CSV_COLS = 16;

interface AuthedRequest extends Request {
  driveToken?: string;
}

interface RawDriveFile {
  id?: string;
  name?: string;
  mimeType?: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  thumbnailLink?: string;
  iconLink?: string;
  trashed?: boolean;
  parents?: string[];
  owners?: Array<{ displayName?: string; emailAddress?: string }>;
  driveId?: string;
}

class DriveApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function getBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  if (token.length < 16 || token.length > 4096 || /\s/.test(token)) {
    return null;
  }
  return token;
}

function requireDriveAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = getBearerToken(req);
  if (!token) {
    res.status(401).json({
      error: 'Missing or invalid Google Drive access token. Please sign in with Google again.',
      code: 'AUTH_REQUIRED',
    });
    return;
  }
  req.driveToken = token;
  next();
}

function sanitizeDriveQueryLiteral(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'").trim().slice(0, 80);
}

function getExtension(name: string, mimeType: string): string {
  if (mimeType === 'application/vnd.google-apps.folder') return '';
  if (mimeType === 'application/vnd.google-apps.document') return 'gdoc';
  if (mimeType === 'application/vnd.google-apps.presentation') return 'gslides';
  if (mimeType === 'application/vnd.google-apps.spreadsheet') return 'gsheet';
  if (mimeType === 'application/vnd.google-apps.drawing') return 'gdraw';
  if (mimeType === 'application/vnd.google-apps.form') return 'gform';

  const lastDot = name.lastIndexOf('.');
  if (lastDot > 0 && lastDot < name.length - 1) {
    return name.slice(lastDot + 1).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 24);
  }
  return '';
}

function classifyDriveFile(
  name: string,
  mimeType: string,
  relativePath: string,
  extension: string,
  isFolder: boolean
): FileCategory {
  if (isFolder) return 'other';

  const haystack = `${relativePath} ${name}`.toLowerCase();

  // Contracts & commercial docs
  if (/\b(msa|sow|nda|contract|agreement|proposal|quote|quotation|invoice|order[\s_-]?form|redline|legal|signed|dpa|terms)\b/.test(haystack)) {
    return 'contract';
  }

  // Presentation decks
  if (
    mimeType === 'application/vnd.google-apps.presentation' ||
    ['ppt', 'pptx', 'key', 'odp'].includes(extension) ||
    /\b(deck|pitch|presentation|slides|keynote|workshop|board[\s_-]?review|kickoff)\b/.test(haystack)
  ) {
    return 'deck';
  }

  // Spreadsheets & models
  if (
    mimeType === 'application/vnd.google-apps.spreadsheet' ||
    ['xls', 'xlsx', 'csv', 'tsv', 'numbers', 'ods'].includes(extension) ||
    /\b(budget|forecast|pricing|financial|tracker|schedule|timeline|workbook|spreadsheet|metrics)\b/.test(haystack)
  ) {
    return 'spreadsheet';
  }

  // Specs, requirements, architecture docs
  if (
    /\b(spec|specs|specification|prd|rfc|architecture|design[\s_-]?doc|blueprint|technical|schema|wireframe|requirements|brief|runbook|handbook|readme|documentation)\b/.test(
      haystack
    ) ||
    ['yaml', 'yml', 'json', 'sql', 'proto', 'openapi'].includes(extension)
  ) {
    return 'spec';
  }

  // Media assets
  if (
    mimeType.startsWith('image/') ||
    mimeType.startsWith('video/') ||
    mimeType.startsWith('audio/') ||
    ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'mp4', 'mov', 'mp3', 'wav', 'fig', 'sketch', 'psd', 'ai'].includes(extension)
  ) {
    return 'media';
  }

  // Deliverables
  if (
    /\b(deliverable|deliverables|final|handoff|report|summary|milestone|phase|launch|audit|roadmap|case[\s_-]?study|package|release|export)\b/.test(
      haystack
    ) ||
    mimeType === 'application/pdf' ||
    extension === 'pdf' ||
    extension === 'zip'
  ) {
    return 'deliverable';
  }

  if (
    mimeType === 'application/vnd.google-apps.document' ||
    ['doc', 'docx', 'md', 'txt', 'rtf', 'odt'].includes(extension)
  ) {
    return 'spec';
  }

  return 'other';
}

async function driveFetchJson<T>(url: string, accessToken: string): Promise<T> {
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });

  if (!res.ok) {
    let message = `Google Drive request failed (${res.status}).`;
    try {
      const payload = (await res.json()) as { error?: { message?: string } };
      if (payload?.error?.message) {
        message = payload.error.message.slice(0, 240);
      }
    } catch {
      // Keep default status message
    }
    throw new DriveApiError(res.status, message);
  }
  return (await res.json()) as T;
}

async function driveFetchText(url: string, accessToken: string): Promise<string> {
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (!res.ok) {
    throw new DriveApiError(res.status, `Unable to read file preview (${res.status}).`);
  }
  const buffer = await res.arrayBuffer();
  const limited = buffer.byteLength > MAX_PREVIEW_CHARS * 2 ? buffer.slice(0, MAX_PREVIEW_CHARS * 2) : buffer;
  const decoded = new TextDecoder('utf-8', { fatal: false }).decode(limited);
  return decoded.slice(0, MAX_PREVIEW_CHARS);
}

function parseCsvPreview(rawCsv: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < rawCsv.length && rows.length < MAX_CSV_ROWS; i++) {
    const ch = rawCsv[i];
    const next = rawCsv[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      if (row.length < MAX_CSV_COLS) row.push(cell.trim().slice(0, 200));
      cell = '';
    } else if (ch === '\n' || (ch === '\r' && next === '\n')) {
      if (ch === '\r') i++;
      if (row.length < MAX_CSV_COLS) row.push(cell.trim().slice(0, 200));
      if (row.some((v) => v.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (rows.length < MAX_CSV_ROWS && (cell.length > 0 || row.length > 0)) {
    if (row.length < MAX_CSV_COLS) row.push(cell.trim().slice(0, 200));
    if (row.some((v) => v.length > 0)) rows.push(row);
  }
  return rows;
}

const syncFolderSchema = z.object({
  folderId: z.string().max(500).optional(),
  folderUrl: z.string().max(500).optional(),
});

const aiFileItemSchema = z.object({
  id: z.string().min(1).max(128),
  name: z.string().min(1).max(300),
  mimeType: z.string().max(200),
  category: z.string().max(40),
  status: z.enum(['approved', 'in_review', 'draft']).optional().default('draft'),
  relativePath: z.string().max(400).optional().default(''),
  ownerDisplayName: z.string().max(120).optional().default(''),
  modifiedTime: z.string().max(64).optional().default(''),
  sizeBytes: z.number().min(0).max(1e15).optional().default(0),
  pinned: z.boolean().optional().default(false),
  webViewLink: z.string().max(500).optional(),
});

const aiBriefRequestSchema = z.object({
  roomName: z.string().min(1).max(200),
  clientName: z.string().max(120).optional().default(''),
  description: z.string().max(500).optional().default(''),
  files: z.array(aiFileItemSchema).min(1).max(120),
});

const aiAskRequestSchema = z.object({
  roomName: z.string().min(1).max(200),
  clientName: z.string().max(120).optional().default(''),
  description: z.string().max(500).optional().default(''),
  question: z.string().min(2).max(400),
  files: z.array(aiFileItemSchema).min(1).max(120),
});

const aiClientUpdateRequestSchema = z.object({
  roomName: z.string().min(1).max(200),
  clientName: z.string().max(120).optional().default(''),
  description: z.string().max(500).optional().default(''),
  tone: z.enum(['executive', 'friendly', 'action_needed']).default('executive'),
  customNote: z.string().max(500).optional().default(''),
  files: z.array(aiFileItemSchema).min(1).max(120),
});

type AiFileInput = z.infer<typeof aiFileItemSchema>;

const GEMINI_MODEL = 'gemini-helium';
const MAX_AI_EXCERPT_FILES = 6;
const MAX_AI_EXCERPT_CHARS = 1800;

let cachedGeminiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  if (!cachedGeminiClient) {
    cachedGeminiClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedGeminiClient;
}

function isExtractableForAi(file: AiFileInput): boolean {
  if (!ID_PATTERN.test(file.id)) return false;
  if (
    file.mimeType === 'application/vnd.google-apps.document' ||
    file.mimeType === 'application/vnd.google-apps.presentation' ||
    file.mimeType === 'application/vnd.google-apps.spreadsheet'
  ) {
    return true;
  }
  if (
    (file.mimeType.startsWith('text/') ||
      file.mimeType === 'application/json' ||
      file.name.toLowerCase().endsWith('.md')) &&
    file.sizeBytes <= 1024 * 1024
  ) {
    return true;
  }
  return false;
}

async function fetchExcerptForAi(
  file: AiFileInput,
  accessToken: string
): Promise<string | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  try {
    let url: string;
    if (
      file.mimeType === 'application/vnd.google-apps.document' ||
      file.mimeType === 'application/vnd.google-apps.presentation'
    ) {
      url = `${DRIVE_API_BASE}/files/${encodeURIComponent(file.id)}/export?mimeType=text%2Fplain`;
    } else if (file.mimeType === 'application/vnd.google-apps.spreadsheet') {
      url = `${DRIVE_API_BASE}/files/${encodeURIComponent(file.id)}/export?mimeType=text%2Fcsv`;
    } else {
      url = `${DRIVE_API_BASE}/files/${encodeURIComponent(file.id)}?alt=media&supportsAllDrives=true`;
    }

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const buffer = await res.arrayBuffer();
    const limited = buffer.byteLength > MAX_AI_EXCERPT_CHARS * 2 ? buffer.slice(0, MAX_AI_EXCERPT_CHARS * 2) : buffer;
    const text = new TextDecoder('utf-8', { fatal: false }).decode(limited).trim();
    if (!text) return null;
    return text.replace(/\s+/g, ' ').slice(0, MAX_AI_EXCERPT_CHARS);
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function buildRoomContextForAi(params: {
  roomName: string;
  clientName: string;
  description: string;
  files: AiFileInput[];
  accessToken: string | null;
  question?: string;
}): Promise<{ contextText: string; excerptCount: number }> {
  const { roomName, clientName, description, files, accessToken, question } = params;

  const excerpts = new Map<string, string>();
  if (accessToken) {
    const queryTokens = (question ?? '')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 3);

    const candidates = files
      .filter(isExtractableForAi)
      .map((file) => {
        let score = 0;
        if (file.pinned) score += 4;
        if (file.status === 'approved') score += 2;
        if (['spec', 'deliverable', 'contract', 'deck'].includes(file.category)) score += 2;
        const hay = `${file.name} ${file.relativePath} ${file.category}`.toLowerCase();
        for (const tok of queryTokens) {
          if (hay.includes(tok)) score += 5;
        }
        return { file, score };
      })
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return (b.file.modifiedTime || '').localeCompare(a.file.modifiedTime || '');
      })
      .slice(0, MAX_AI_EXCERPT_FILES);

    const results = await Promise.all(
      candidates.map(async ({ file }) => {
        const text = await fetchExcerptForAi(file, accessToken);
        return { id: file.id, text };
      })
    );
    for (const r of results) {
      if (r.text) excerpts.set(r.id, r.text);
    }
  }

  const lines: string[] = [
    `Deal Room: ${roomName}`,
    `Client: ${clientName || 'Not specified'}`,
    `Description: ${description || 'None provided'}`,
    `Total indexed files: ${files.length}`,
    '',
    'Indexed Files (JSON lines):',
  ];

  for (const file of files) {
    const entry: Record<string, unknown> = {
      id: file.id,
      name: file.name,
      category: file.category,
      status: file.status,
      path: file.relativePath || file.name,
      owner: file.ownerDisplayName || undefined,
      modified: file.modifiedTime ? file.modifiedTime.slice(0, 10) : undefined,
      pinned: file.pinned || undefined,
    };
    const excerpt = excerpts.get(file.id);
    if (excerpt) {
      entry.excerpt = excerpt;
    }
    lines.push(JSON.stringify(entry));
  }

  return { contextText: lines.join('\n'), excerptCount: excerpts.size };
}

function handleGeminiRouteError(err: unknown, res: Response, fallbackMessage: string): void {
  const message = err instanceof Error ? err.message : '';
  if (message === 'GEMINI_API_KEY_MISSING') {
    res.status(503).json({
      error: 'Gemini AI is not configured yet. Please add GEMINI_API_KEY in Settings > Secrets.',
    });
    return;
  }
  const status = (err as { status?: number })?.status;
  if (status === 401 || status === 403 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(message)) {
    res.status(403).json({
      error: 'The Gemini API key appears invalid or unauthorized. Please check Settings > Secrets.',
    });
    return;
  }
  if (status === 429 || /RESOURCE_EXHAUSTED/i.test(message)) {
    res.status(429).json({
      error: 'AI quota limit reached. Please wait a moment and try again.',
    });
    return;
  }
  console.error('[FolioRoom AI Error]', message);
  res.status(502).json({ error: fallbackMessage });
}

async function callGeminiWithRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    const status = (err as { status?: number })?.status;
    if (status && status >= 500 && status < 600) {
      await new Promise((resolve) => setTimeout(resolve, 600));
      return fn();
    }
    throw err;
  }
}

function filterValidCitations(ids: unknown, validSet: Set<string>): string[] {
  if (!Array.isArray(ids)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of ids) {
    if (typeof raw === 'string' && validSet.has(raw) && !seen.has(raw)) {
      seen.add(raw);
      out.push(raw);
    }
    if (out.length >= 6) break;
  }
  return out;
}

async function listFolderChildren(
  folderId: string,
  accessToken: string
): Promise<RawDriveFile[]> {
  const items: RawDriveFile[] = [];
  let pageToken: string | undefined;

  do {
    const params = new URLSearchParams({
      q: `'${sanitizeDriveQueryLiteral(folderId)}' in parents and trashed = false`,
      pageSize: '100',
      supportsAllDrives: 'true',
      includeItemsFromAllDrives: 'true',
      fields:
        'nextPageToken,files(id,name,mimeType,size,modifiedTime,webViewLink,thumbnailLink,iconLink,parents,owners(displayName))',
    });
    if (pageToken) params.set('pageToken', pageToken);

    const data = await driveFetchJson<{ nextPageToken?: string; files?: RawDriveFile[] }>(
      `${DRIVE_API_BASE}/files?${params.toString()}`,
      accessToken
    );

    if (Array.isArray(data.files)) {
      items.push(...data.files);
    }
    pageToken = data.nextPageToken;
  } while (pageToken && items.length < MAX_SYNC_ITEMS);

  return items;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/drive/folders', requireDriveAuth, async (req: AuthedRequest, res: Response) => {
    try {
      const accessToken = req.driveToken!;
      const rawSearch = typeof req.query.q === 'string' ? req.query.q : '';
      const safeSearch = sanitizeDriveQueryLiteral(rawSearch);

      const queryParts = ["mimeType = 'application/vnd.google-apps.folder'", 'trashed = false'];
      if (safeSearch.length > 0) {
        queryParts.push(`name contains '${safeSearch}'`);
      }

      const params = new URLSearchParams({
        q: queryParts.join(' and '),
        pageSize: '40',
        orderBy: 'modifiedTime desc',
        supportsAllDrives: 'true',
        includeItemsFromAllDrives: 'true',
        fields: 'files(id,name,modifiedTime,webViewLink,driveId,owners(displayName))',
      });

      const data = await driveFetchJson<{ files?: RawDriveFile[] }>(
        `${DRIVE_API_BASE}/files?${params.toString()}`,
        accessToken
      );

      const folders: DriveFolderOption[] = (data.files ?? [])
        .filter((f): f is RawDriveFile & { id: string } => typeof f.id === 'string' && ID_PATTERN.test(f.id))
        .map((f) => ({
          id: f.id,
          name: (f.name ?? 'Untitled Folder').slice(0, 200),
          modifiedTime: (f.modifiedTime ?? '').slice(0, 64),
          webViewLink: sanitizeHttpsUrl(f.webViewLink, 500),
          ownerDisplayName: (f.owners?.[0]?.displayName ?? '').slice(0, 160),
          driveId: f.driveId ? f.driveId.slice(0, 128) : undefined,
        }));

      res.json({ folders });
    } catch (err) {
      if (err instanceof DriveApiError) {
        res.status(err.status === 401 ? 401 : err.status >= 400 && err.status < 500 ? err.status : 502).json({
          error: err.status === 401 ? 'Google Drive session expired. Please reconnect your account.' : err.message,
          code: err.status === 401 ? 'AUTH_EXPIRED' : 'DRIVE_ERROR',
        });
        return;
      }
      res.status(500).json({ error: 'Failed to list Google Drive folders.' });
    }
  });

  app.post('/api/sync/folder', requireDriveAuth, async (req: AuthedRequest, res: Response) => {
    const startMs = Date.now();
    try {
      const parsed = syncFolderSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid sync request body.' });
        return;
      }

      const rawIdentifier = parsed.data.folderId || parsed.data.folderUrl || '';
      const rootFolderId = extractDriveFolderId(rawIdentifier);
      if (!rootFolderId || !ID_PATTERN.test(rootFolderId)) {
        res.status(400).json({
          error: 'Please select a valid Google Drive folder or paste a Drive folder URL.',
        });
        return;
      }

      const accessToken = req.driveToken!;

      const rootParams = new URLSearchParams({
        supportsAllDrives: 'true',
        fields: 'id,name,mimeType,webViewLink,trashed',
      });

      const rootMeta = await driveFetchJson<RawDriveFile>(
        `${DRIVE_API_BASE}/files/${encodeURIComponent(rootFolderId)}?${rootParams.toString()}`,
        accessToken
      );

      if (rootMeta.trashed) {
        res.status(404).json({ error: 'That Google Drive folder is in the trash.' });
        return;
      }

      if (rootMeta.mimeType !== 'application/vnd.google-apps.folder') {
        res.status(400).json({ error: 'The provided link points to a file, not a Google Drive folder.' });
        return;
      }

      const queue: Array<{ id: string; path: string; depth: number }> = [
        { id: rootFolderId, path: '', depth: 0 },
      ];
      const visitedFolders = new Set<string>([rootFolderId]);
      const indexedFiles: SyncedFilePayload[] = [];
      const seenIds = new Set<string>();
      const categoryCounts: CategoryCounts = createEmptyCategoryCounts();
      let fileCount = 0;
      let folderCount = 0;
      let totalBytes = 0;
      let truncated = false;

      while (queue.length > 0) {
        if (indexedFiles.length >= MAX_SYNC_ITEMS || visitedFolders.size > MAX_FOLDERS_VISITED) {
          truncated = true;
          break;
        }

        const current = queue.shift()!;
        const children = await listFolderChildren(current.id, accessToken);

        for (const child of children) {
          if (indexedFiles.length >= MAX_SYNC_ITEMS) {
            truncated = true;
            break;
          }

          if (!child.id || !ID_PATTERN.test(child.id) || seenIds.has(child.id)) {
            continue;
          }
          seenIds.add(child.id);

          const isFolder = child.mimeType === 'application/vnd.google-apps.folder';
          const name = (child.name ?? (isFolder ? 'Untitled Folder' : 'Untitled File')).slice(0, 300);
          const mimeType = (child.mimeType ?? 'application/octet-stream').slice(0, 200);
          const extension = getExtension(name, mimeType);
          const relativePath = current.path ? `${current.path}/${name}`.slice(0, 500) : name.slice(0, 500);
          const sizeParsed = child.size ? Number(child.size) : 0;
          const sizeBytes = Number.isFinite(sizeParsed) && sizeParsed >= 0 ? Math.floor(sizeParsed) : 0;
          const category = classifyDriveFile(name, mimeType, relativePath, extension, isFolder);

          indexedFiles.push({
            id: child.id,
            name,
            mimeType,
            category,
            extension,
            sizeBytes,
            parentFolderId: current.id.slice(0, 128),
            relativePath,
            webViewLink: sanitizeHttpsUrl(child.webViewLink, 600),
            thumbnailLink: sanitizeHttpsUrl(child.thumbnailLink, 1000),
            iconLink: sanitizeHttpsUrl(child.iconLink, 600),
            ownerDisplayName: (child.owners?.[0]?.displayName ?? '').slice(0, 160),
            modifiedTime: (child.modifiedTime ?? '').slice(0, 64),
            isFolder,
          });

          if (isFolder) {
            folderCount++;
            if (current.depth < MAX_SYNC_DEPTH && !visitedFolders.has(child.id)) {
              if (visitedFolders.size < MAX_FOLDERS_VISITED) {
                visitedFolders.add(child.id);
                queue.push({ id: child.id, path: relativePath, depth: current.depth + 1 });
              } else {
                truncated = true;
              }
            } else if (current.depth >= MAX_SYNC_DEPTH) {
              truncated = true;
            }
          } else {
            fileCount++;
            totalBytes += sizeBytes;
            categoryCounts[category]++;
          }
        }
      }

      const payload: SyncFolderResponse = {
        folder: {
          id: rootFolderId,
          name: (rootMeta.name ?? 'Project Deal Room').slice(0, 200),
          webViewLink:
            sanitizeHttpsUrl(rootMeta.webViewLink, 500) ||
            `https://drive.google.com/drive/folders/${rootFolderId}`,
        },
        files: indexedFiles,
        fileCount,
        folderCount,
        totalBytes,
        categoryCounts,
        truncated,
        durationMs: Math.max(1, Date.now() - startMs),
      };

      res.json(payload);
    } catch (err) {
      if (err instanceof DriveApiError) {
        res.status(err.status === 401 ? 401 : err.status >= 400 && err.status < 500 ? err.status : 502).json({
          error:
            err.status === 401
              ? 'Google Drive session expired. Please reconnect your account.'
              : err.status === 404
              ? 'Folder not found or you do not have access to it.'
              : err.message,
          code: err.status === 401 ? 'AUTH_EXPIRED' : 'DRIVE_ERROR',
        });
        return;
      }
      res.status(500).json({ error: 'Unable to sync Google Drive folder right now.' });
    }
  });

  app.get('/api/drive/files/:fileId/preview', requireDriveAuth, async (req: AuthedRequest, res: Response) => {
    try {
      const fileId = req.params.fileId;
      if (!fileId || !ID_PATTERN.test(fileId)) {
        res.status(400).json({ error: 'Invalid file ID.' });
        return;
      }

      const accessToken = req.driveToken!;
      const metaParams = new URLSearchParams({
        supportsAllDrives: 'true',
        fields: 'id,name,mimeType,size,thumbnailLink,webViewLink',
      });
      const meta = await driveFetchJson<RawDriveFile>(
        `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?${metaParams.toString()}`,
        accessToken
      );

      const mimeType = meta.mimeType ?? 'application/octet-stream';
      const name = (meta.name ?? 'Untitled File').slice(0, 300);
      const sizeBytes = meta.size ? Number(meta.size) : 0;
      const thumbnailLink = sanitizeHttpsUrl(meta.thumbnailLink, 1000);
      const webViewLink = sanitizeHttpsUrl(meta.webViewLink, 600);

      let preview: FilePreviewResponse = {
        id: fileId,
        name,
        mimeType,
        kind: 'unsupported',
        thumbnailLink,
        webViewLink,
        note: 'Open this file in Google Drive to inspect the full formatted content.',
      };

      if (mimeType === 'application/vnd.google-apps.document' || mimeType === 'application/vnd.google-apps.presentation') {
        const text = await driveFetchText(
          `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}/export?mimeType=text%2Fplain`,
          accessToken
        );
        preview = {
          id: fileId,
          name,
          mimeType,
          kind: 'text',
          text: text.trim() || 'This document currently has no extractable text.',
          thumbnailLink,
          webViewLink,
        };
      } else if (mimeType === 'application/vnd.google-apps.spreadsheet') {
        const csv = await driveFetchText(
          `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}/export?mimeType=text%2Fcsv`,
          accessToken
        );
        const rows = parseCsvPreview(csv);
        preview = {
          id: fileId,
          name,
          mimeType,
          kind: 'table',
          rows,
          thumbnailLink,
          webViewLink,
          note: rows.length >= MAX_CSV_ROWS ? `Showing first ${MAX_CSV_ROWS} rows.` : undefined,
        };
      } else if (
        (mimeType.startsWith('text/') || mimeType === 'application/json' || name.toLowerCase().endsWith('.md')) &&
        sizeBytes <= 2 * 1024 * 1024
      ) {
        const raw = await driveFetchText(
          `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
          accessToken
        );
        if (mimeType === 'text/csv' || name.toLowerCase().endsWith('.csv')) {
          preview = {
            id: fileId,
            name,
            mimeType,
            kind: 'table',
            rows: parseCsvPreview(raw),
            thumbnailLink,
            webViewLink,
          };
        } else {
          preview = {
            id: fileId,
            name,
            mimeType,
            kind: 'text',
            text: raw,
            thumbnailLink,
            webViewLink,
          };
        }
      } else if (mimeType.startsWith('image/') && thumbnailLink) {
        preview = {
          id: fileId,
          name,
          mimeType,
          kind: 'image',
          thumbnailLink,
          webViewLink,
        };
      } else if (thumbnailLink) {
        preview = {
          id: fileId,
          name,
          mimeType,
          kind: 'image',
          thumbnailLink,
          webViewLink,
          note: 'Preview thumbnail shown. Open in Google Drive for full document.',
        };
      }

      res.json(preview);
    } catch (err) {
      if (err instanceof DriveApiError) {
        res.status(err.status === 401 ? 401 : err.status >= 400 && err.status < 500 ? err.status : 502).json({
          error:
            err.status === 401
              ? 'Google Drive session expired. Please reconnect your account.'
              : err.message,
          code: err.status === 401 ? 'AUTH_EXPIRED' : 'DRIVE_ERROR',
        });
        return;
      }
      res.status(500).json({ error: 'Unable to load file preview.' });
    }
  });

  app.post('/api/ai/brief', async (req: Request, res: Response) => {
    try {
      const parsed = aiBriefRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid deal room summary request.' });
        return;
      }

      const ai = getGeminiClient();
      const accessToken = getBearerToken(req);
      const { roomName, clientName, description, files } = parsed.data;
      const validIds = new Set(files.map((f) => f.id));

      const { contextText, excerptCount } = await buildRoomContextForAi({
        roomName,
        clientName,
        description,
        files,
        accessToken,
      });

      const interaction = await callGeminiWithRetry(() =>
        ai.interactions.create({
          model: GEMINI_MODEL,
          input: `Analyze this client project deal room and produce a crisp 3-bullet executive brief.\n\n${contextText}`,
          system_instruction:
            'You are an executive deal-room analyst for FolioRoom. Produce a concise, accurate summary strictly grounded in the provided files, status badges (approved, in_review, draft), categories, and text excerpts. Never invent facts, numbers, or file IDs. Only cite exact file "id" strings present in the input. Keep each bullet crisp (1–2 sentences) and executive-ready.',
          generation_config: { thinking_level: 'low' },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                headline: {
                  type: 'string',
                  description: 'One-sentence executive status headline for the deal room.',
                },
                projectScope: {
                  type: 'object',
                  properties: {
                    heading: { type: 'string' },
                    detail: { type: 'string' },
                    citedFileIds: { type: 'array', items: { type: 'string' } },
                  },
                  required: ['heading', 'detail', 'citedFileIds'],
                },
                keyDeliverablesReady: {
                  type: 'object',
                  properties: {
                    heading: { type: 'string' },
                    detail: { type: 'string' },
                    citedFileIds: { type: 'array', items: { type: 'string' } },
                  },
                  required: ['heading', 'detail', 'citedFileIds'],
                },
                pendingItems: {
                  type: 'object',
                  properties: {
                    heading: { type: 'string' },
                    detail: { type: 'string' },
                    citedFileIds: { type: 'array', items: { type: 'string' } },
                  },
                  required: ['heading', 'detail', 'citedFileIds'],
                },
              },
              required: ['headline', 'projectScope', 'keyDeliverablesReady', 'pendingItems'],
            },
          },
        })
      );

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty summary. Please try again.' });
        return;
      }

      const data = JSON.parse(rawText) as {
        headline?: string;
        projectScope?: { heading?: string; detail?: string; citedFileIds?: unknown };
        keyDeliverablesReady?: { heading?: string; detail?: string; citedFileIds?: unknown };
        pendingItems?: { heading?: string; detail?: string; citedFileIds?: unknown };
      };

      const brief: AiDealRoomBrief = {
        headline: String(data.headline || `${roomName} — ${files.length} indexed files analyzed.`).slice(0, 240),
        projectScope: {
          heading: 'Project Scope',
          detail: String(data.projectScope?.detail || 'No project scope details available yet.').slice(0, 500),
          citedFileIds: filterValidCitations(data.projectScope?.citedFileIds, validIds),
        },
        keyDeliverablesReady: {
          heading: 'Key Deliverables Ready',
          detail: String(data.keyDeliverablesReady?.detail || 'No approved deliverables identified yet.').slice(0, 500),
          citedFileIds: filterValidCitations(data.keyDeliverablesReady?.citedFileIds, validIds),
        },
        pendingItems: {
          heading: 'Pending Items',
          detail: String(data.pendingItems?.detail || 'All indexed items appear finalized.').slice(0, 500),
          citedFileIds: filterValidCitations(data.pendingItems?.citedFileIds, validIds),
        },
        generatedAt: new Date().toISOString(),
        analyzedFileCount: files.length,
        analyzedExcerptCount: excerptCount,
      };

      res.json(brief);
    } catch (err) {
      handleGeminiRouteError(err, res, 'Unable to generate the AI Deal-Room Brief right now.');
    }
  });

  app.post('/api/ai/ask', async (req: Request, res: Response) => {
    try {
      const parsed = aiAskRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Please enter a valid question (2–400 characters).' });
        return;
      }

      const ai = getGeminiClient();
      const accessToken = getBearerToken(req);
      const { roomName, clientName, description, question, files } = parsed.data;
      const validIds = new Set(files.map((f) => f.id));

      const { contextText } = await buildRoomContextForAi({
        roomName,
        clientName,
        description,
        files,
        accessToken,
        question,
      });

      const interaction = await callGeminiWithRetry(() =>
        ai.interactions.create({
          model: GEMINI_MODEL,
          input: `User question: ${question}\n\n${contextText}`,
          system_instruction:
            'You are a concise, grounded deal-room assistant for FolioRoom. Answer the user or client question strictly based on the provided deal-room files, statuses, categories, and excerpts. Be direct (2–4 crisp sentences max). Always cite exact matching file "id" strings in citedFileIds so the user can click straight to them. If information is missing from the files, say so plainly without fabricating details. Also suggest 2–3 short follow-up questions relevant to this room.',
          generation_config: { thinking_level: 'low' },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                answer: {
                  type: 'string',
                  description: 'Concise answer grounded strictly in the deal-room files.',
                },
                citedFileIds: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Exact IDs of matching files referenced in the answer.',
                },
                followUpSuggestions: {
                  type: 'array',
                  items: { type: 'string' },
                  description: '2 to 3 short natural-language follow-up questions.',
                },
              },
              required: ['answer', 'citedFileIds', 'followUpSuggestions'],
            },
          },
        })
      );

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty answer. Please try again.' });
        return;
      }

      const data = JSON.parse(rawText) as {
        answer?: string;
        citedFileIds?: unknown;
        followUpSuggestions?: unknown;
      };

      const followUps = Array.isArray(data.followUpSuggestions)
        ? data.followUpSuggestions
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .map((s) => s.trim().slice(0, 80))
            .slice(0, 3)
        : [];

      const response: AiQaResponse = {
        question,
        answer: String(data.answer || 'No relevant details were found in the indexed files.').slice(0, 900),
        citedFileIds: filterValidCitations(data.citedFileIds, validIds),
        followUpSuggestions: followUps,
        generatedAt: new Date().toISOString(),
      };

      res.json(response);
    } catch (err) {
      handleGeminiRouteError(err, res, 'Unable to answer that question right now.');
    }
  });

  app.post('/api/ai/client-update', async (req: Request, res: Response) => {
    try {
      const parsed = aiClientUpdateRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid client update request.' });
        return;
      }

      const ai = getGeminiClient();
      const { roomName, clientName, description, tone, customNote, files } = parsed.data;

      const approved = files.filter((f) => f.status === 'approved');
      const inReview = files.filter((f) => f.status === 'in_review');
      const drafts = files.filter((f) => f.status === 'draft');

      const formatList = (items: AiFileInput[]) =>
        items
          .slice(0, 15)
          .map((f) => {
            const safeUrl = sanitizeHttpsUrl(f.webViewLink, 400);
            return `- ${f.name} (${f.category})${safeUrl ? ` — ${safeUrl}` : ''}`;
          })
          .join('\n') || '- None';

      const toneGuide =
        tone === 'action_needed'
          ? 'Direct, polite, and action-oriented. Clearly highlight items awaiting client sign-off and ask for feedback or approval.'
          : tone === 'friendly'
          ? 'Warm, approachable, and collaborative weekly check-in email.'
          : 'Concise, executive-ready status snapshot suitable for leadership.';

      const prompt = [
        `Draft a ready-to-send client status update email.`,
        `Deal Room: ${roomName}`,
        `Client: ${clientName || 'Client Team'}`,
        description ? `Engagement Summary: ${description}` : '',
        customNote ? `Personal Note to weave in naturally: ${customNote}` : '',
        `Tone: ${toneGuide}`,
        `Overall Progress: ${approved.length} of ${files.length} files approved (${Math.round((approved.length / files.length) * 100)}%).`,
        '',
        `Approved Deliverables (${approved.length}):\n${formatList(approved)}`,
        '',
        `In Review (${inReview.length}):\n${formatList(inReview)}`,
        '',
        `Draft / In Progress (${drafts.length}):\n${formatList(drafts)}`,
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await callGeminiWithRetry(() =>
        ai.interactions.create({
          model: GEMINI_MODEL,
          input: prompt,
          system_instruction:
            'You are a sharp client-delivery writer for FolioRoom. Write a clean, plain-text email subject and body strictly grounded in the listed files and statuses. Do not invent dates, budgets, or links. If URLs are provided for a file, you may include them naturally on the same bullet line. Keep the body crisp and ready to copy-paste into email (no markdown bold/headers).',
          generation_config: { thinking_level: 'low' },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                subject: { type: 'string', description: 'Concise email subject line.' },
                body: { type: 'string', description: 'Plain-text ready-to-send email body.' },
              },
              required: ['subject', 'body'],
            },
          },
        })
      );

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty email draft. Please try again.' });
        return;
      }

      const data = JSON.parse(rawText) as { subject?: string; body?: string };
      const response: AiClientUpdateResponse = {
        subject: String(data.subject || `Status Update: ${roomName}`).slice(0, 200),
        body: String(data.body || '').slice(0, 4000),
        tone,
        generatedAt: new Date().toISOString(),
      };

      res.json(response);
    } catch (err) {
      handleGeminiRouteError(err, res, 'Unable to generate the client update email right now.');
    }
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`FolioRoom server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start FolioRoom server:', err);
  process.exit(1);
});
