// server.ts
import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { z } from "zod";

// src/types/dealRoom.ts
var ID_PATTERN = /^[a-zA-Z0-9_-]{3,128}$/;
function createEmptyCategoryCounts() {
  return {
    deliverable: 0,
    deck: 0,
    spec: 0,
    contract: 0,
    spreadsheet: 0,
    media: 0,
    other: 0
  };
}
function sanitizeHttpsUrl(raw, maxLen = 600) {
  if (!raw || typeof raw !== "string") return "";
  const trimmed = raw.trim().slice(0, maxLen);
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:") {
      return parsed.toString().slice(0, maxLen);
    }
    return "";
  } catch {
    return "";
  }
}
function extractDriveFolderId(input) {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (ID_PATTERN.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (!parsed.hostname.endsWith("google.com")) return null;
    const match = parsed.pathname.match(/\/folders\/([a-zA-Z0-9_-]{3,128})/);
    if (match?.[1]) return match[1];
    const queryId = parsed.searchParams.get("id");
    if (queryId && ID_PATTERN.test(queryId)) return queryId;
  } catch {
    return null;
  }
  return null;
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var DRIVE_API_BASE = "https://www.googleapis.com/drive/v3";
var MAX_SYNC_DEPTH = 6;
var MAX_SYNC_ITEMS = 500;
var MAX_FOLDERS_VISITED = 60;
var MAX_PREVIEW_CHARS = 24e3;
var MAX_CSV_ROWS = 40;
var MAX_CSV_COLS = 16;
var DriveApiError = class extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
};
function getBearerToken(req) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) return null;
  const token = header.slice("Bearer ".length).trim();
  if (token.length < 16 || token.length > 4096 || /\s/.test(token)) {
    return null;
  }
  return token;
}
function requireDriveAuth(req, res, next) {
  const token = getBearerToken(req);
  if (!token) {
    res.status(401).json({
      error: "Missing or invalid Google Drive access token. Please sign in with Google again.",
      code: "AUTH_REQUIRED"
    });
    return;
  }
  req.driveToken = token;
  next();
}
function sanitizeDriveQueryLiteral(value) {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'").trim().slice(0, 80);
}
function getExtension(name, mimeType) {
  if (mimeType === "application/vnd.google-apps.folder") return "";
  if (mimeType === "application/vnd.google-apps.document") return "gdoc";
  if (mimeType === "application/vnd.google-apps.presentation") return "gslides";
  if (mimeType === "application/vnd.google-apps.spreadsheet") return "gsheet";
  if (mimeType === "application/vnd.google-apps.drawing") return "gdraw";
  if (mimeType === "application/vnd.google-apps.form") return "gform";
  const lastDot = name.lastIndexOf(".");
  if (lastDot > 0 && lastDot < name.length - 1) {
    return name.slice(lastDot + 1).toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 24);
  }
  return "";
}
function classifyDriveFile(name, mimeType, relativePath, extension, isFolder) {
  if (isFolder) return "other";
  const haystack = `${relativePath} ${name}`.toLowerCase();
  if (/\b(msa|sow|nda|contract|agreement|proposal|quote|quotation|invoice|order[\s_-]?form|redline|legal|signed|dpa|terms)\b/.test(haystack)) {
    return "contract";
  }
  if (mimeType === "application/vnd.google-apps.presentation" || ["ppt", "pptx", "key", "odp"].includes(extension) || /\b(deck|pitch|presentation|slides|keynote|workshop|board[\s_-]?review|kickoff)\b/.test(haystack)) {
    return "deck";
  }
  if (mimeType === "application/vnd.google-apps.spreadsheet" || ["xls", "xlsx", "csv", "tsv", "numbers", "ods"].includes(extension) || /\b(budget|forecast|pricing|financial|tracker|schedule|timeline|workbook|spreadsheet|metrics)\b/.test(haystack)) {
    return "spreadsheet";
  }
  if (/\b(spec|specs|specification|prd|rfc|architecture|design[\s_-]?doc|blueprint|technical|schema|wireframe|requirements|brief|runbook|handbook|readme|documentation)\b/.test(
    haystack
  ) || ["yaml", "yml", "json", "sql", "proto", "openapi"].includes(extension)) {
    return "spec";
  }
  if (mimeType.startsWith("image/") || mimeType.startsWith("video/") || mimeType.startsWith("audio/") || ["png", "jpg", "jpeg", "webp", "gif", "svg", "mp4", "mov", "mp3", "wav", "fig", "sketch", "psd", "ai"].includes(extension)) {
    return "media";
  }
  if (/\b(deliverable|deliverables|final|handoff|report|summary|milestone|phase|launch|audit|roadmap|case[\s_-]?study|package|release|export)\b/.test(
    haystack
  ) || mimeType === "application/pdf" || extension === "pdf" || extension === "zip") {
    return "deliverable";
  }
  if (mimeType === "application/vnd.google-apps.document" || ["doc", "docx", "md", "txt", "rtf", "odt"].includes(extension)) {
    return "spec";
  }
  return "other";
}
async function driveFetchJson(url, accessToken) {
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json"
    }
  });
  if (!res.ok) {
    let message = `Google Drive request failed (${res.status}).`;
    try {
      const payload = await res.json();
      if (payload?.error?.message) {
        message = payload.error.message.slice(0, 240);
      }
    } catch {
    }
    throw new DriveApiError(res.status, message);
  }
  return await res.json();
}
async function driveFetchText(url, accessToken) {
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`
    }
  });
  if (!res.ok) {
    throw new DriveApiError(res.status, `Unable to read file preview (${res.status}).`);
  }
  const buffer = await res.arrayBuffer();
  const limited = buffer.byteLength > MAX_PREVIEW_CHARS * 2 ? buffer.slice(0, MAX_PREVIEW_CHARS * 2) : buffer;
  const decoded = new TextDecoder("utf-8", { fatal: false }).decode(limited);
  return decoded.slice(0, MAX_PREVIEW_CHARS);
}
function parseCsvPreview(rawCsv) {
  const rows = [];
  let row = [];
  let cell = "";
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
    } else if (ch === ",") {
      if (row.length < MAX_CSV_COLS) row.push(cell.trim().slice(0, 200));
      cell = "";
    } else if (ch === "\n" || ch === "\r" && next === "\n") {
      if (ch === "\r") i++;
      if (row.length < MAX_CSV_COLS) row.push(cell.trim().slice(0, 200));
      if (row.some((v) => v.length > 0)) rows.push(row);
      row = [];
      cell = "";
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
var syncFolderSchema = z.object({
  folderId: z.string().max(500).optional(),
  folderUrl: z.string().max(500).optional()
});
async function listFolderChildren(folderId, accessToken) {
  const items = [];
  let pageToken;
  do {
    const params = new URLSearchParams({
      q: `'${sanitizeDriveQueryLiteral(folderId)}' in parents and trashed = false`,
      pageSize: "100",
      supportsAllDrives: "true",
      includeItemsFromAllDrives: "true",
      fields: "nextPageToken,files(id,name,mimeType,size,modifiedTime,webViewLink,thumbnailLink,iconLink,parents,owners(displayName))"
    });
    if (pageToken) params.set("pageToken", pageToken);
    const data = await driveFetchJson(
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
  app.use(express.json({ limit: "512kb" }));
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });
  app.get("/api/drive/folders", requireDriveAuth, async (req, res) => {
    try {
      const accessToken = req.driveToken;
      const rawSearch = typeof req.query.q === "string" ? req.query.q : "";
      const safeSearch = sanitizeDriveQueryLiteral(rawSearch);
      const queryParts = ["mimeType = 'application/vnd.google-apps.folder'", "trashed = false"];
      if (safeSearch.length > 0) {
        queryParts.push(`name contains '${safeSearch}'`);
      }
      const params = new URLSearchParams({
        q: queryParts.join(" and "),
        pageSize: "40",
        orderBy: "modifiedTime desc",
        supportsAllDrives: "true",
        includeItemsFromAllDrives: "true",
        fields: "files(id,name,modifiedTime,webViewLink,driveId,owners(displayName))"
      });
      const data = await driveFetchJson(
        `${DRIVE_API_BASE}/files?${params.toString()}`,
        accessToken
      );
      const folders = (data.files ?? []).filter((f) => typeof f.id === "string" && ID_PATTERN.test(f.id)).map((f) => ({
        id: f.id,
        name: (f.name ?? "Untitled Folder").slice(0, 200),
        modifiedTime: (f.modifiedTime ?? "").slice(0, 64),
        webViewLink: sanitizeHttpsUrl(f.webViewLink, 500),
        ownerDisplayName: (f.owners?.[0]?.displayName ?? "").slice(0, 160),
        driveId: f.driveId ? f.driveId.slice(0, 128) : void 0
      }));
      res.json({ folders });
    } catch (err) {
      if (err instanceof DriveApiError) {
        res.status(err.status === 401 ? 401 : err.status >= 400 && err.status < 500 ? err.status : 502).json({
          error: err.status === 401 ? "Google Drive session expired. Please reconnect your account." : err.message,
          code: err.status === 401 ? "AUTH_EXPIRED" : "DRIVE_ERROR"
        });
        return;
      }
      res.status(500).json({ error: "Failed to list Google Drive folders." });
    }
  });
  app.post("/api/sync/folder", requireDriveAuth, async (req, res) => {
    const startMs = Date.now();
    try {
      const parsed = syncFolderSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Invalid sync request body." });
        return;
      }
      const rawIdentifier = parsed.data.folderId || parsed.data.folderUrl || "";
      const rootFolderId = extractDriveFolderId(rawIdentifier);
      if (!rootFolderId || !ID_PATTERN.test(rootFolderId)) {
        res.status(400).json({
          error: "Please select a valid Google Drive folder or paste a Drive folder URL."
        });
        return;
      }
      const accessToken = req.driveToken;
      const rootParams = new URLSearchParams({
        supportsAllDrives: "true",
        fields: "id,name,mimeType,webViewLink,trashed"
      });
      const rootMeta = await driveFetchJson(
        `${DRIVE_API_BASE}/files/${encodeURIComponent(rootFolderId)}?${rootParams.toString()}`,
        accessToken
      );
      if (rootMeta.trashed) {
        res.status(404).json({ error: "That Google Drive folder is in the trash." });
        return;
      }
      if (rootMeta.mimeType !== "application/vnd.google-apps.folder") {
        res.status(400).json({ error: "The provided link points to a file, not a Google Drive folder." });
        return;
      }
      const queue = [
        { id: rootFolderId, path: "", depth: 0 }
      ];
      const visitedFolders = /* @__PURE__ */ new Set([rootFolderId]);
      const indexedFiles = [];
      const seenIds = /* @__PURE__ */ new Set();
      const categoryCounts = createEmptyCategoryCounts();
      let fileCount = 0;
      let folderCount = 0;
      let totalBytes = 0;
      let truncated = false;
      while (queue.length > 0) {
        if (indexedFiles.length >= MAX_SYNC_ITEMS || visitedFolders.size > MAX_FOLDERS_VISITED) {
          truncated = true;
          break;
        }
        const current = queue.shift();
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
          const isFolder = child.mimeType === "application/vnd.google-apps.folder";
          const name = (child.name ?? (isFolder ? "Untitled Folder" : "Untitled File")).slice(0, 300);
          const mimeType = (child.mimeType ?? "application/octet-stream").slice(0, 200);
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
            thumbnailLink: sanitizeHttpsUrl(child.thumbnailLink, 1e3),
            iconLink: sanitizeHttpsUrl(child.iconLink, 600),
            ownerDisplayName: (child.owners?.[0]?.displayName ?? "").slice(0, 160),
            modifiedTime: (child.modifiedTime ?? "").slice(0, 64),
            isFolder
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
      const payload = {
        folder: {
          id: rootFolderId,
          name: (rootMeta.name ?? "Project Deal Room").slice(0, 200),
          webViewLink: sanitizeHttpsUrl(rootMeta.webViewLink, 500) || `https://drive.google.com/drive/folders/${rootFolderId}`
        },
        files: indexedFiles,
        fileCount,
        folderCount,
        totalBytes,
        categoryCounts,
        truncated,
        durationMs: Math.max(1, Date.now() - startMs)
      };
      res.json(payload);
    } catch (err) {
      if (err instanceof DriveApiError) {
        res.status(err.status === 401 ? 401 : err.status >= 400 && err.status < 500 ? err.status : 502).json({
          error: err.status === 401 ? "Google Drive session expired. Please reconnect your account." : err.status === 404 ? "Folder not found or you do not have access to it." : err.message,
          code: err.status === 401 ? "AUTH_EXPIRED" : "DRIVE_ERROR"
        });
        return;
      }
      res.status(500).json({ error: "Unable to sync Google Drive folder right now." });
    }
  });
  app.get("/api/drive/files/:fileId/preview", requireDriveAuth, async (req, res) => {
    try {
      const fileId = req.params.fileId;
      if (!fileId || !ID_PATTERN.test(fileId)) {
        res.status(400).json({ error: "Invalid file ID." });
        return;
      }
      const accessToken = req.driveToken;
      const metaParams = new URLSearchParams({
        supportsAllDrives: "true",
        fields: "id,name,mimeType,size,thumbnailLink,webViewLink"
      });
      const meta = await driveFetchJson(
        `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?${metaParams.toString()}`,
        accessToken
      );
      const mimeType = meta.mimeType ?? "application/octet-stream";
      const name = (meta.name ?? "Untitled File").slice(0, 300);
      const sizeBytes = meta.size ? Number(meta.size) : 0;
      const thumbnailLink = sanitizeHttpsUrl(meta.thumbnailLink, 1e3);
      const webViewLink = sanitizeHttpsUrl(meta.webViewLink, 600);
      let preview = {
        id: fileId,
        name,
        mimeType,
        kind: "unsupported",
        thumbnailLink,
        webViewLink,
        note: "Open this file in Google Drive to inspect the full formatted content."
      };
      if (mimeType === "application/vnd.google-apps.document" || mimeType === "application/vnd.google-apps.presentation") {
        const text = await driveFetchText(
          `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}/export?mimeType=text%2Fplain`,
          accessToken
        );
        preview = {
          id: fileId,
          name,
          mimeType,
          kind: "text",
          text: text.trim() || "This document currently has no extractable text.",
          thumbnailLink,
          webViewLink
        };
      } else if (mimeType === "application/vnd.google-apps.spreadsheet") {
        const csv = await driveFetchText(
          `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}/export?mimeType=text%2Fcsv`,
          accessToken
        );
        const rows = parseCsvPreview(csv);
        preview = {
          id: fileId,
          name,
          mimeType,
          kind: "table",
          rows,
          thumbnailLink,
          webViewLink,
          note: rows.length >= MAX_CSV_ROWS ? `Showing first ${MAX_CSV_ROWS} rows.` : void 0
        };
      } else if ((mimeType.startsWith("text/") || mimeType === "application/json" || name.toLowerCase().endsWith(".md")) && sizeBytes <= 2 * 1024 * 1024) {
        const raw = await driveFetchText(
          `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
          accessToken
        );
        if (mimeType === "text/csv" || name.toLowerCase().endsWith(".csv")) {
          preview = {
            id: fileId,
            name,
            mimeType,
            kind: "table",
            rows: parseCsvPreview(raw),
            thumbnailLink,
            webViewLink
          };
        } else {
          preview = {
            id: fileId,
            name,
            mimeType,
            kind: "text",
            text: raw,
            thumbnailLink,
            webViewLink
          };
        }
      } else if (mimeType.startsWith("image/") && thumbnailLink) {
        preview = {
          id: fileId,
          name,
          mimeType,
          kind: "image",
          thumbnailLink,
          webViewLink
        };
      } else if (thumbnailLink) {
        preview = {
          id: fileId,
          name,
          mimeType,
          kind: "image",
          thumbnailLink,
          webViewLink,
          note: "Preview thumbnail shown. Open in Google Drive for full document."
        };
      }
      res.json(preview);
    } catch (err) {
      if (err instanceof DriveApiError) {
        res.status(err.status === 401 ? 401 : err.status >= 400 && err.status < 500 ? err.status : 502).json({
          error: err.status === 401 ? "Google Drive session expired. Please reconnect your account." : err.message,
          code: err.status === 401 ? "AUTH_EXPIRED" : "DRIVE_ERROR"
        });
        return;
      }
      res.status(500).json({ error: "Unable to load file preview." });
    }
  });
  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexPath = path.resolve(distDir, "index.html");
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send("Build output not found.");
      }
    });
  }
  const port = Number(process.env.PORT || 3e3);
  app.listen(port, "0.0.0.0", () => {
    console.log(`FolioRoom server listening on http://localhost:${port}`);
  });
}
startServer().catch((err) => {
  console.error("Failed to start FolioRoom server:", err);
  process.exit(1);
});
