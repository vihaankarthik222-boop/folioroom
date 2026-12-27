import {
  resolveReviewStatus,
  type AiClientUpdateResponse,
  type AiDealRoomBrief,
  type AiQaResponse,
  type ClientUpdateTone,
  type DealRoomRecord,
  type FilePreviewResponse,
  type IndexedFileRecord,
  type SyncRunRecord,
} from '../types/dealRoom';

export const SAMPLE_ROOM_ID = 'sample_northwind_q4_launch';
export const SAMPLE_OWNER_ID = 'demo_visitor';

const nowIso = new Date().toISOString();
const daysAgoIso = (days: number) => new Date(Date.now() - days * 86400000).toISOString();

export const SAMPLE_DEAL_ROOM: DealRoomRecord = {
  id: SAMPLE_ROOM_ID,
  ownerId: SAMPLE_OWNER_ID,
  folderId: SAMPLE_ROOM_ID,
  folderName: 'Northwind Platform Launch — Q4',
  folderUrl: 'https://drive.google.com/drive/folders/sample-northwind-q4',
  customTitle: 'Northwind Platform Launch — Q4',
  clientName: 'Northwind Logistics',
  description: 'Executive decks, technical architecture specs, signed commercial terms, and rollout deliverables for the Q4 platform launch.',
  accentColor: 'blue',
  logoUrl: '',
  fileCount: 9,
  folderCount: 3,
  totalBytes: 24_860_000,
  truncated: false,
  categoryCounts: {
    deliverable: 2,
    deck: 2,
    spec: 2,
    contract: 1,
    spreadsheet: 1,
    media: 1,
    other: 0,
  },
  lastSyncStatus: 'synced',
  lastSyncDurationMs: 1420,
  lastSyncedAt: daysAgoIso(0),
  createdAt: daysAgoIso(18),
  updatedAt: daysAgoIso(0),
};

export const SAMPLE_FILES: IndexedFileRecord[] = [
  // Subfolders
  {
    id: 'sample_folder_decks',
    roomId: SAMPLE_ROOM_ID,
    ownerId: SAMPLE_OWNER_ID,
    name: '01 Executive Decks',
    mimeType: 'application/vnd.google-apps.folder',
    category: 'other',
    extension: '',
    sizeBytes: 0,
    parentFolderId: SAMPLE_ROOM_ID,
    relativePath: '01 Executive Decks',
    webViewLink: 'https://drive.google.com/drive/folders/sample-decks',
    thumbnailLink: '',
    iconLink: '',
    ownerDisplayName: 'Maya Chen',
    modifiedTime: daysAgoIso(1),
    pinned: false,
    isFolder: true,
    syncedAt: nowIso,
    createdAt: daysAgoIso(18),
    updatedAt: daysAgoIso(1),
  },
  {
    id: 'sample_folder_specs',
    roomId: SAMPLE_ROOM_ID,
    ownerId: SAMPLE_OWNER_ID,
    name: '02 Technical Specs',
    mimeType: 'application/vnd.google-apps.folder',
    category: 'other',
    extension: '',
    sizeBytes: 0,
    parentFolderId: SAMPLE_ROOM_ID,
    relativePath: '02 Technical Specs',
    webViewLink: 'https://drive.google.com/drive/folders/sample-specs',
    thumbnailLink: '',
    iconLink: '',
    ownerDisplayName: 'Devon Patel',
    modifiedTime: daysAgoIso(2),
    pinned: false,
    isFolder: true,
    syncedAt: nowIso,
    createdAt: daysAgoIso(18),
    updatedAt: daysAgoIso(2),
  },
  {
    id: 'sample_folder_legal',
    roomId: SAMPLE_ROOM_ID,
    ownerId: SAMPLE_OWNER_ID,
    name: '03 Legal & Commercial',
    mimeType: 'application/vnd.google-apps.folder',
    category: 'other',
    extension: '',
    sizeBytes: 0,
    parentFolderId: SAMPLE_ROOM_ID,
    relativePath: '03 Legal & Commercial',
    webViewLink: 'https://drive.google.com/drive/folders/sample-legal',
    thumbnailLink: '',
    iconLink: '',
    ownerDisplayName: 'Claire Bennett',
    modifiedTime: daysAgoIso(5),
    pinned: false,
    isFolder: true,
    syncedAt: nowIso,
    createdAt: daysAgoIso(18),
    updatedAt: daysAgoIso(5),
  },

  // Files
  {
    id: 'sample_deck_launch',
    roomId: SAMPLE_ROOM_ID,
    ownerId: SAMPLE_OWNER_ID,
    name: 'Q4 Executive Launch Deck.gslides',
    mimeType: 'application/vnd.google-apps.presentation',
    category: 'deck',
    extension: 'gslides',
    sizeBytes: 6_420_000,
    parentFolderId: 'sample_folder_decks',
    relativePath: '01 Executive Decks/Q4 Executive Launch Deck.gslides',
    webViewLink: 'https://docs.google.com/presentation/d/sample-q4-launch-deck',
    thumbnailLink: '',
    iconLink: '',
    ownerDisplayName: 'Maya Chen',
    modifiedTime: daysAgoIso(0),
    pinned: true,
    isFolder: false,
    reviewStatus: 'approved',
    syncedAt: nowIso,
    createdAt: daysAgoIso(14),
    updatedAt: daysAgoIso(0),
  },
  {
    id: 'sample_deck_roadmap',
    roomId: SAMPLE_ROOM_ID,
    ownerId: SAMPLE_OWNER_ID,
    name: 'Phase 2 Product Roadmap Workshop.pptx',
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    category: 'deck',
    extension: 'pptx',
    sizeBytes: 4_890_000,
    parentFolderId: 'sample_folder_decks',
    relativePath: '01 Executive Decks/Phase 2 Product Roadmap Workshop.pptx',
    webViewLink: 'https://drive.google.com/file/d/sample-roadmap-workshop',
    thumbnailLink: '',
    iconLink: '',
    ownerDisplayName: 'Maya Chen',
    modifiedTime: daysAgoIso(3),
    pinned: false,
    isFolder: false,
    reviewStatus: 'in_review',
    syncedAt: nowIso,
    createdAt: daysAgoIso(10),
    updatedAt: daysAgoIso(3),
  },
  {
    id: 'sample_spec_architecture',
    roomId: SAMPLE_ROOM_ID,
    ownerId: SAMPLE_OWNER_ID,
    name: 'API & Integration Architecture Spec.gdoc',
    mimeType: 'application/vnd.google-apps.document',
    category: 'spec',
    extension: 'gdoc',
    sizeBytes: 840_000,
    parentFolderId: 'sample_folder_specs',
    relativePath: '02 Technical Specs/API & Integration Architecture Spec.gdoc',
    webViewLink: 'https://docs.google.com/document/d/sample-architecture-spec',
    thumbnailLink: '',
    iconLink: '',
    ownerDisplayName: 'Devon Patel',
    modifiedTime: daysAgoIso(1),
    pinned: true,
    isFolder: false,
    reviewStatus: 'approved',
    syncedAt: nowIso,
    createdAt: daysAgoIso(16),
    updatedAt: daysAgoIso(1),
  },
  {
    id: 'sample_spec_security',
    roomId: SAMPLE_ROOM_ID,
    ownerId: SAMPLE_OWNER_ID,
    name: 'SSO & Data Governance Requirements.md',
    mimeType: 'text/markdown',
    category: 'spec',
    extension: 'md',
    sizeBytes: 128_000,
    parentFolderId: 'sample_folder_specs',
    relativePath: '02 Technical Specs/SSO & Data Governance Requirements.md',
    webViewLink: 'https://drive.google.com/file/d/sample-sso-requirements',
    thumbnailLink: '',
    iconLink: '',
    ownerDisplayName: 'Devon Patel',
    modifiedTime: daysAgoIso(4),
    pinned: false,
    isFolder: false,
    reviewStatus: 'draft',
    syncedAt: nowIso,
    createdAt: daysAgoIso(9),
    updatedAt: daysAgoIso(4),
  },
  {
    id: 'sample_contract_sow',
    roomId: SAMPLE_ROOM_ID,
    ownerId: SAMPLE_OWNER_ID,
    name: 'Statement of Work — Q4 Rollout (Signed).pdf',
    mimeType: 'application/pdf',
    category: 'contract',
    extension: 'pdf',
    sizeBytes: 1_240_000,
    parentFolderId: 'sample_folder_legal',
    relativePath: '03 Legal & Commercial/Statement of Work — Q4 Rollout (Signed).pdf',
    webViewLink: 'https://drive.google.com/file/d/sample-sow-signed',
    thumbnailLink: '',
    iconLink: '',
    ownerDisplayName: 'Claire Bennett',
    modifiedTime: daysAgoIso(6),
    pinned: true,
    isFolder: false,
    reviewStatus: 'approved',
    syncedAt: nowIso,
    createdAt: daysAgoIso(18),
    updatedAt: daysAgoIso(6),
  },
  {
    id: 'sample_sheet_budget',
    roomId: SAMPLE_ROOM_ID,
    ownerId: SAMPLE_OWNER_ID,
    name: 'Launch Milestone & Budget Tracker.gsheet',
    mimeType: 'application/vnd.google-apps.spreadsheet',
    category: 'spreadsheet',
    extension: 'gsheet',
    sizeBytes: 312_000,
    parentFolderId: SAMPLE_ROOM_ID,
    relativePath: 'Launch Milestone & Budget Tracker.gsheet',
    webViewLink: 'https://docs.google.com/spreadsheets/d/sample-budget-tracker',
    thumbnailLink: '',
    iconLink: '',
    ownerDisplayName: 'Claire Bennett',
    modifiedTime: daysAgoIso(1),
    pinned: false,
    isFolder: false,
    reviewStatus: 'in_review',
    syncedAt: nowIso,
    createdAt: daysAgoIso(15),
    updatedAt: daysAgoIso(1),
  },
  {
    id: 'sample_deliverable_handoff',
    roomId: SAMPLE_ROOM_ID,
    ownerId: SAMPLE_OWNER_ID,
    name: 'Final Migration Readiness Report.pdf',
    mimeType: 'application/pdf',
    category: 'deliverable',
    extension: 'pdf',
    sizeBytes: 3_620_000,
    parentFolderId: SAMPLE_ROOM_ID,
    relativePath: 'Final Migration Readiness Report.pdf',
    webViewLink: 'https://drive.google.com/file/d/sample-migration-report',
    thumbnailLink: '',
    iconLink: '',
    ownerDisplayName: 'Devon Patel',
    modifiedTime: daysAgoIso(2),
    pinned: false,
    isFolder: false,
    reviewStatus: 'in_review',
    syncedAt: nowIso,
    createdAt: daysAgoIso(8),
    updatedAt: daysAgoIso(2),
  },
  {
    id: 'sample_deliverable_kit',
    roomId: SAMPLE_ROOM_ID,
    ownerId: SAMPLE_OWNER_ID,
    name: 'Partner Enablement Handoff Package.zip',
    mimeType: 'application/zip',
    category: 'deliverable',
    extension: 'zip',
    sizeBytes: 5_180_000,
    parentFolderId: SAMPLE_ROOM_ID,
    relativePath: 'Partner Enablement Handoff Package.zip',
    webViewLink: 'https://drive.google.com/file/d/sample-handoff-zip',
    thumbnailLink: '',
    iconLink: '',
    ownerDisplayName: 'Maya Chen',
    modifiedTime: daysAgoIso(5),
    pinned: false,
    isFolder: false,
    reviewStatus: 'draft',
    syncedAt: nowIso,
    createdAt: daysAgoIso(7),
    updatedAt: daysAgoIso(5),
  },
  {
    id: 'sample_media_boardroom',
    roomId: SAMPLE_ROOM_ID,
    ownerId: SAMPLE_OWNER_ID,
    name: 'Executive Kickoff Key Visual.jpg',
    mimeType: 'image/jpeg',
    category: 'media',
    extension: 'jpg',
    sizeBytes: 2_230_000,
    parentFolderId: SAMPLE_ROOM_ID,
    relativePath: 'Executive Kickoff Key Visual.jpg',
    webViewLink: 'https://drive.google.com/file/d/sample-kickoff-visual',
    thumbnailLink: '/src/assets/images/deal_room_lobby_1798113738279.jpg',
    iconLink: '',
    ownerDisplayName: 'Maya Chen',
    modifiedTime: daysAgoIso(3),
    pinned: false,
    isFolder: false,
    reviewStatus: 'approved',
    syncedAt: nowIso,
    createdAt: daysAgoIso(12),
    updatedAt: daysAgoIso(3),
  },
];

export const SAMPLE_SYNC_RUNS: SyncRunRecord[] = [
  {
    id: 'sample_run_3',
    roomId: SAMPLE_ROOM_ID,
    ownerId: SAMPLE_OWNER_ID,
    status: 'completed',
    filesIndexed: 9,
    addedCount: 2,
    updatedCount: 3,
    removedCount: 0,
    durationMs: 1420,
    errorMessage: '',
    syncedBy: 'Sample Workspace',
    createdAt: daysAgoIso(0),
  },
  {
    id: 'sample_run_2',
    roomId: SAMPLE_ROOM_ID,
    ownerId: SAMPLE_OWNER_ID,
    status: 'completed',
    filesIndexed: 7,
    addedCount: 3,
    updatedCount: 1,
    removedCount: 1,
    durationMs: 1180,
    errorMessage: '',
    syncedBy: 'Sample Workspace',
    createdAt: daysAgoIso(4),
  },
  {
    id: 'sample_run_1',
    roomId: SAMPLE_ROOM_ID,
    ownerId: SAMPLE_OWNER_ID,
    status: 'completed',
    filesIndexed: 5,
    addedCount: 5,
    updatedCount: 0,
    removedCount: 0,
    durationMs: 960,
    errorMessage: '',
    syncedBy: 'Sample Workspace',
    createdAt: daysAgoIso(18),
  },
];

export const SAMPLE_PREVIEWS: Record<string, FilePreviewResponse> = {
  sample_deck_launch: {
    id: 'sample_deck_launch',
    name: 'Q4 Executive Launch Deck.gslides',
    mimeType: 'application/vnd.google-apps.presentation',
    kind: 'text',
    text: `Slide 1 — Northwind Platform Launch (Q4 Executive Review)
Prepared for Northwind Logistics Leadership Team

Slide 2 — Launch Objectives
• Cut regional dispatch handoff latency by 38% across 14 hubs.
• Migrate 100% of carrier manifests to the unified API gateway.
• Deliver zero-downtime cutover before peak winter shipping window.

Slide 3 — Rollout Readiness Summary
• Engineering & QA sign-off completed across staging and shadow traffic.
• Legal & commercial SOW executed; SLA addendum archived in Legal & Commercial.
• Regional operations training sessions scheduled for Weeks 1–2 of rollout.

Slide 4 — Next Steps
• Final sign-off on Migration Readiness Report.
• Confirm go-live maintenance window with Northwind IT.`,
  },
  sample_deck_roadmap: {
    id: 'sample_deck_roadmap',
    name: 'Phase 2 Product Roadmap Workshop.pptx',
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    kind: 'text',
    text: `Workshop Agenda — Phase 2 Planning

1. Automated Customs Documentation (Q1 Target)
   Reduce manual broker entry with structured manifest exports.

2. Real-Time Exception Alerts (Q1–Q2)
   Configurable webhook triggers for weather and port-delay rerouting.

3. Self-Serve Partner Portal (Q2)
   Read-only deal rooms and milestone trackers for enterprise accounts.`,
  },
  sample_spec_architecture: {
    id: 'sample_spec_architecture',
    name: 'API & Integration Architecture Spec.gdoc',
    mimeType: 'application/vnd.google-apps.document',
    kind: 'text',
    text: `API & Integration Architecture Specification
Status: Approved · Owner: Devon Patel

1. Overview
All Northwind ERP events route through the authenticated HTTPS ingestion gateway. Payloads are validated against strict JSON schemas prior to indexing.

2. Authentication & Access Control
• Short-lived OAuth bearer tokens held strictly in session memory.
• Per-tenant database isolation enforcing strict owner-scoped reads and writes.
• Read-only Drive integration ensures original source files are never mutated.

3. Reliability Targets
• Sync latency target: < 2.5s for folders up to 150 items.
• Automatic idempotent re-indexing preserves pinned highlights and manual tags.`,
  },
  sample_spec_security: {
    id: 'sample_spec_security',
    name: 'SSO & Data Governance Requirements.md',
    mimeType: 'text/markdown',
    kind: 'text',
    text: `# SSO & Data Governance Requirements (Draft)

## Scope
Covers federated Google Workspace sign-in, session lifetime, and audit retention for Northwind Logistics.

## Open Questions
- Confirm retention window for sync audit logs (default: 12 months).
- Verify whether regional EU hubs require dedicated bucket residency.
- Approve final role matrix for read-only client preview links.`,
  },
  sample_contract_sow: {
    id: 'sample_contract_sow',
    name: 'Statement of Work — Q4 Rollout (Signed).pdf',
    mimeType: 'application/pdf',
    kind: 'text',
    text: `Statement of Work — Executive Summary (Demo Preview)
Effective Date: October 15 · Status: Approved & Signed

Deliverables Included:
1. Production API Gateway & Staging Shadow Test
2. Q4 Executive Launch Deck & Stakeholder Readout
3. Final Migration Readiness Report
4. Partner Enablement Handoff Package

Commercial Terms:
Fixed-fee milestone billing across Kickoff (40%), Readiness Sign-Off (35%), and Go-Live Acceptance (25%).`,
  },
  sample_sheet_budget: {
    id: 'sample_sheet_budget',
    name: 'Launch Milestone & Budget Tracker.gsheet',
    mimeType: 'application/vnd.google-apps.spreadsheet',
    kind: 'table',
    rows: [
      ['Milestone', 'Owner', 'Target Date', 'Budget', 'Status'],
      ['Architecture Spec Sign-Off', 'Devon Patel', 'Nov 12', '$45,000', 'Approved'],
      ['Shadow Traffic Validation', 'Devon Patel', 'Nov 26', '$32,500', 'Approved'],
      ['Executive Launch Deck', 'Maya Chen', 'Dec 04', '$18,000', 'Approved'],
      ['Migration Readiness Report', 'Devon Patel', 'Dec 11', '$24,000', 'In Review'],
      ['Partner Enablement Kit', 'Maya Chen', 'Dec 18', '$15,500', 'Draft'],
      ['Production Cutover', 'Claire Bennett', 'Dec 29', '$28,000', 'In Review'],
    ],
    note: 'Sample spreadsheet preview data for demo exploration.',
  },
  sample_deliverable_handoff: {
    id: 'sample_deliverable_handoff',
    name: 'Final Migration Readiness Report.pdf',
    mimeType: 'application/pdf',
    kind: 'text',
    text: `Final Migration Readiness Report — Key Findings (In Review)

• Data Parity Check: 99.98% match across 1.4M historical shipping records.
• Latency Benchmark: p95 response time measured at 142ms under 2x peak load.
• Rollback Drill: Verified full cutback completes in under 4 minutes.
• Remaining Action: Sign-off from Regional Ops Lead prior to final approval.`,
  },
  sample_deliverable_kit: {
    id: 'sample_deliverable_kit',
    name: 'Partner Enablement Handoff Package.zip',
    mimeType: 'application/zip',
    kind: 'unsupported',
    note: 'Archive bundle containing onboarding PDFs, quick-start guides, and template assets (sample item).',
  },
  sample_media_boardroom: {
    id: 'sample_media_boardroom',
    name: 'Executive Kickoff Key Visual.jpg',
    mimeType: 'image/jpeg',
    kind: 'image',
    thumbnailLink: '/src/assets/images/deal_room_lobby_1798113738279.jpg',
    note: 'Sample visual asset preview.',
  },
};

export const SAMPLE_AI_BRIEF: AiDealRoomBrief = {
  headline: 'Northwind Q4 Platform Launch — 4 approved assets ready, 5 items in active review or draft.',
  projectScope: {
    heading: 'Project Scope',
    detail:
      'Q4 rollout for Northwind Logistics spanning unified API gateway migration, executive stakeholder alignment, SSO governance, and partner enablement handoff under the signed Statement of Work.',
    citedFileIds: ['sample_contract_sow', 'sample_spec_architecture', 'sample_sheet_budget'],
  },
  keyDeliverablesReady: {
    heading: 'Key Deliverables Ready',
    detail:
      'Executive launch slides, API & Integration Architecture Spec, signed Q4 Statement of Work, and kickoff key visual are marked Approved and ready for client sign-off.',
    citedFileIds: [
      'sample_deck_launch',
      'sample_spec_architecture',
      'sample_contract_sow',
      'sample_media_boardroom',
    ],
  },
  pendingItems: {
    heading: 'Pending Items',
    detail:
      'Migration Readiness Report, Phase 2 Roadmap deck, and Launch Budget Tracker remain In Review; SSO governance requirements and the Partner Enablement Package are still in Draft awaiting finalization.',
    citedFileIds: [
      'sample_deliverable_handoff',
      'sample_deck_roadmap',
      'sample_sheet_budget',
      'sample_spec_security',
      'sample_deliverable_kit',
    ],
  },
  generatedAt: new Date().toISOString(),
  analyzedFileCount: 9,
  analyzedExcerptCount: 7,
};

export function getSampleAiAnswer(question: string): AiQaResponse {
  const q = question.toLowerCase().trim();
  const now = new Date().toISOString();

  if (/\b(spec|specs|architecture|sso|security|governance|technical|api)\b/.test(q)) {
    return {
      question,
      answer:
        'The API & Integration Architecture Spec is approved and documents the HTTPS ingestion gateway, session-only OAuth tokens, owner-scoped isolation, and <2.5s sync target. SSO & Data Governance Requirements is currently a Draft covering federated sign-in, audit retention, and open residency questions.',
      citedFileIds: ['sample_spec_architecture', 'sample_spec_security'],
      followUpSuggestions: [
        'Which items are still pending approval?',
        'Summarize the commercial terms and SOW',
        'What are the latest deliverables?',
      ],
      generatedAt: now,
    };
  }

  if (/\b(contract|sow|legal|signed|billing|payment|terms|commercial)\b/.test(q)) {
    return {
      question,
      answer:
        'The signed Statement of Work (effective October 15) covers four core deliverables—Production API Gateway, Executive Launch Deck, Migration Readiness Report, and Partner Enablement Package—with milestone billing split 40% at Kickoff, 35% at Readiness Sign-Off, and 25% at Go-Live Acceptance.',
      citedFileIds: ['sample_contract_sow', 'sample_sheet_budget'],
      followUpSuggestions: [
        'Summarize the specs',
        'What is the budget status?',
        'What are the latest deliverables?',
      ],
      generatedAt: now,
    };
  }

  if (/\b(budget|cost|money|tracker|milestone|timeline|schedule|sheet|spreadsheet)\b/.test(q)) {
    return {
      question,
      answer:
        'The Launch Milestone & Budget Tracker lists six tracked milestones totaling $163,000: Architecture Spec Sign-Off ($45K), Shadow Traffic Validation ($32.5K), and Executive Launch Deck ($18K) are Approved; Migration Readiness Report ($24K) and Production Cutover ($28K) are In Review; and Partner Enablement Kit ($15.5K) is in Draft.',
      citedFileIds: ['sample_sheet_budget', 'sample_deliverable_handoff', 'sample_deliverable_kit'],
      followUpSuggestions: [
        'What is still pending approval?',
        'Summarize the commercial terms and SOW',
        'Show the executive decks',
      ],
      generatedAt: now,
    };
  }

  if (/\b(deck|decks|slides|presentation|roadmap|workshop|executive)\b/.test(q)) {
    return {
      question,
      answer:
        'There are two executive decks: the approved Q4 Executive Launch Deck (targeting 38% lower dispatch latency and zero-downtime cutover) and the Phase 2 Product Roadmap Workshop deck (currently In Review, outlining automated customs docs, real-time alerts, and a self-serve partner portal).',
      citedFileIds: ['sample_deck_launch', 'sample_deck_roadmap'],
      followUpSuggestions: [
        'What are the latest deliverables?',
        'Summarize the specs',
        'What is still pending approval?',
      ],
      generatedAt: now,
    };
  }

  if (/\b(pending|review|draft|todo|next|blocker|remaining|unapproved|open)\b/.test(q)) {
    return {
      question,
      answer:
        'Three files are currently In Review (Final Migration Readiness Report, Phase 2 Roadmap Workshop, and Launch Milestone & Budget Tracker) and two remain in Draft (SSO & Data Governance Requirements and Partner Enablement Handoff Package). Completing Regional Ops sign-off on the readiness report is the main blocker before cutover.',
      citedFileIds: [
        'sample_deliverable_handoff',
        'sample_deck_roadmap',
        'sample_sheet_budget',
        'sample_spec_security',
        'sample_deliverable_kit',
      ],
      followUpSuggestions: [
        'What is already approved?',
        'Summarize the specs',
        'What is the budget status?',
      ],
      generatedAt: now,
    };
  }

  if (/\b(approved|ready|complete|completed|done|final|signed off)\b/.test(q)) {
    return {
      question,
      answer:
        'Four files are Approved and client-ready: the Q4 Executive Launch Deck, API & Integration Architecture Spec, signed Statement of Work, and Executive Kickoff Key Visual.',
      citedFileIds: [
        'sample_deck_launch',
        'sample_spec_architecture',
        'sample_contract_sow',
        'sample_media_boardroom',
      ],
      followUpSuggestions: [
        'What is still pending approval?',
        'What are the latest deliverables?',
        'What is the budget status?',
      ],
      generatedAt: now,
    };
  }

  return {
    question,
    answer:
      'The most recently updated deliverables include the approved Q4 Executive Launch Deck (updated today), the API & Integration Architecture Spec, and the Launch Milestone & Budget Tracker. The Final Migration Readiness Report shows 99.98% data parity and 142ms p95 latency, awaiting Regional Ops sign-off alongside the Draft Partner Enablement Package.',
    citedFileIds: [
      'sample_deck_launch',
      'sample_deliverable_handoff',
      'sample_spec_architecture',
      'sample_sheet_budget',
      'sample_deliverable_kit',
    ],
    followUpSuggestions: [
      'Summarize the specs',
      'What is still pending approval?',
      'What is the budget status?',
    ],
    generatedAt: now,
  };
}

export function getSampleClientUpdate(params: {
  roomName: string;
  clientName: string;
  tone: ClientUpdateTone;
  customNote?: string;
  files: IndexedFileRecord[];
}): AiClientUpdateResponse {
  const { roomName, clientName, tone, customNote, files } = params;
  const nonFolders = files.filter((f) => !f.isFolder);
  const approved = nonFolders.filter((f) => resolveReviewStatus(f) === 'approved');
  const inReview = nonFolders.filter((f) => resolveReviewStatus(f) === 'in_review');
  const drafts = nonFolders.filter((f) => resolveReviewStatus(f) === 'draft');
  const greetingName = clientName.trim() ? `${clientName.trim()} team` : 'team';
  const noteLine = customNote?.trim() ? `\n${customNote.trim()}\n` : '';
  const approvedLines = approved.slice(0, 5).map((f) => `• ${f.name}`).join('\n') || '• None yet';
  const reviewLines = inReview.slice(0, 5).map((f) => `• ${f.name}`).join('\n') || '• None pending review';
  const draftLines = drafts.slice(0, 4).map((f) => `• ${f.name}`).join('\n');

  if (tone === 'action_needed') {
    return {
      tone,
      subject: `Action requested: ${inReview.length} item${inReview.length === 1 ? '' : 's'} ready for review — ${roomName}`,
      body: `Hi ${greetingName},

Here is a quick checkpoint on ${roomName} (${approved.length} of ${nonFolders.length} deliverables approved).${noteLine}
Ready for your review & sign-off:
${reviewLines}

Already approved and locked in:
${approvedLines}${draftLines ? `\n\nIn progress (draft):\n${draftLines}` : ''}

Once you share feedback or sign off on the items above, we can finalize the remaining deliverables and lock the rollout schedule.

Best regards,
Project Delivery Team`,
      generatedAt: new Date().toISOString(),
    };
  }

  if (tone === 'friendly') {
    return {
      tone,
      subject: `Quick update on ${roomName} — ${approved.length}/${nonFolders.length} approved!`,
      body: `Hi ${greetingName},

Hope your week is going great! Wanted to send over a quick snapshot of where things stand in your ${roomName} deal room.${noteLine}
Approved & good to go:
${approvedLines}

Currently in review (would love your eyes when you have a moment):
${reviewLines}${draftLines ? `\n\nStill wrapping up:\n${draftLines}` : ''}

Everything is organized in your deal room hub—let us know if you'd like to hop on a quick call to walk through any of the latest files.

Warmly,
Project Delivery Team`,
      generatedAt: new Date().toISOString(),
    };
  }

  return {
    tone,
    subject: `Executive Status Update: ${roomName} (${approved.length}/${nonFolders.length} Approved)`,
    body: `Hello ${greetingName},

Below is the latest executive status summary for ${roomName}. Overall readiness stands at ${
      nonFolders.length > 0 ? Math.round((approved.length / nonFolders.length) * 100) : 0
    }% approved.${noteLine}
Approved Deliverables (${approved.length}):
${approvedLines}

Awaiting Review (${inReview.length}):
${reviewLines}${draftLines ? `\n\nIn Progress / Draft (${drafts.length}):\n${draftLines}` : ''}

Next Step: Confirm sign-off on items currently in review to proceed to final handoff.

Regards,
Project Delivery Team`,
    generatedAt: new Date().toISOString(),
  };
}
