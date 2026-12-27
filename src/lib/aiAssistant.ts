import {
  getRoomDisplayName,
  resolveReviewStatus,
  sanitizeHttpsUrl,
  type AiClientUpdateResponse,
  type AiDealRoomBrief,
  type AiQaResponse,
  type ClientUpdateTone,
  type DealRoomRecord,
  type IndexedFileRecord,
} from '../types/dealRoom';

interface AiFileSummaryPayload {
  id: string;
  name: string;
  mimeType: string;
  category: string;
  status: string;
  relativePath: string;
  ownerDisplayName: string;
  modifiedTime: string;
  sizeBytes: number;
  pinned: boolean;
  webViewLink?: string;
}

function serializeRoomFiles(files: IndexedFileRecord[]): AiFileSummaryPayload[] {
  return files
    .filter((f) => !f.isFolder)
    .slice(0, 120)
    .map((f) => ({
      id: f.id,
      name: f.name.slice(0, 300),
      mimeType: f.mimeType.slice(0, 200),
      category: f.category,
      status: resolveReviewStatus(f),
      relativePath: f.relativePath.slice(0, 400),
      ownerDisplayName: f.ownerDisplayName.slice(0, 120),
      modifiedTime: f.modifiedTime.slice(0, 64),
      sizeBytes: Math.max(0, Math.floor(f.sizeBytes)),
      pinned: Boolean(f.pinned),
      webViewLink: sanitizeHttpsUrl(f.webViewLink, 500) || undefined,
    }));
}

async function postAiJson<T>(
  endpoint: string,
  body: Record<string, unknown>,
  driveToken: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (driveToken) {
    headers.Authorization = `Bearer ${driveToken}`;
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  const payload = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(payload.error || `AI request failed (${res.status}).`);
  }
  return payload;
}

export async function generateDealRoomBrief(params: {
  room: DealRoomRecord;
  files: IndexedFileRecord[];
  driveToken: string | null;
}): Promise<AiDealRoomBrief> {
  const { room, files, driveToken } = params;
  return postAiJson<AiDealRoomBrief>(
    '/api/ai/brief',
    {
      roomName: getRoomDisplayName(room),
      clientName: room.clientName || '',
      description: room.description || '',
      files: serializeRoomFiles(files),
    },
    driveToken
  );
}

export async function askDealRoomQuestion(params: {
  room: DealRoomRecord;
  files: IndexedFileRecord[];
  question: string;
  driveToken: string | null;
}): Promise<AiQaResponse> {
  const { room, files, question, driveToken } = params;
  return postAiJson<AiQaResponse>(
    '/api/ai/ask',
    {
      roomName: getRoomDisplayName(room),
      clientName: room.clientName || '',
      description: room.description || '',
      question: question.trim(),
      files: serializeRoomFiles(files),
    },
    driveToken
  );
}

export async function generateClientUpdate(params: {
  room: DealRoomRecord;
  files: IndexedFileRecord[];
  tone: ClientUpdateTone;
  customNote?: string;
  driveToken: string | null;
}): Promise<AiClientUpdateResponse> {
  const { room, files, tone, customNote, driveToken } = params;
  return postAiJson<AiClientUpdateResponse>(
    '/api/ai/client-update',
    {
      roomName: getRoomDisplayName(room),
      clientName: room.clientName || '',
      description: room.description || '',
      tone,
      customNote: (customNote ?? '').trim().slice(0, 500),
      files: serializeRoomFiles(files),
    },
    driveToken
  );
}
