import { useEffect, useState } from 'react';
import {
  Mail,
  Sparkles,
  Copy,
  Check,
  X,
  Loader2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import {
  copyLinkToClipboard,
  getRoomDisplayName,
  type ClientUpdateTone,
  type DealRoomRecord,
  type IndexedFileRecord,
} from '../types/dealRoom';
import { generateClientUpdate } from '../lib/aiAssistant';
import { SAMPLE_ROOM_ID, getSampleClientUpdate } from '../data/sampleDealRoom';

interface ClientUpdateModalProps {
  open: boolean;
  room: DealRoomRecord | null;
  files: IndexedFileRecord[];
  driveToken: string | null;
  isDemoMode: boolean;
  onClose: () => void;
  onCopied: (label: string) => void;
}

const TONE_OPTIONS: Array<{ key: ClientUpdateTone; label: string; hint: string }> = [
  { key: 'executive', label: 'Executive Brief', hint: 'Crisp status snapshot for leadership' },
  { key: 'friendly', label: 'Friendly Check-In', hint: 'Warm weekly update for day-to-day teams' },
  { key: 'action_needed', label: 'Action Needed', hint: 'Highlights files awaiting sign-off' },
];

export function ClientUpdateModal({
  open,
  room,
  files,
  driveToken,
  isDemoMode,
  onClose,
  onCopied,
}: ClientUpdateModalProps) {
  const [tone, setTone] = useState<ClientUpdateTone>('executive');
  const [customNote, setCustomNote] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [hasDraft, setHasDraft] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'all' | 'subject' | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setCopiedKey(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    setHasDraft(false);
    setSubject('');
    setBody('');
    setError(null);
  }, [room?.id]);

  if (!open || !room) return null;

  const isSample = isDemoMode || room.id === SAMPLE_ROOM_ID;
  const nonFolders = files.filter((f) => !f.isFolder);

  const handleGenerate = async (selectedTone: ClientUpdateTone = tone) => {
    if (nonFolders.length === 0) {
      setError('No indexed files found in this room yet to draft an update.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      if (isSample) {
        await new Promise((resolve) => setTimeout(resolve, 350));
        const draft = getSampleClientUpdate({
          roomName: getRoomDisplayName(room),
          clientName: room.clientName,
          tone: selectedTone,
          customNote,
          files: nonFolders,
        });
        setSubject(draft.subject);
        setBody(draft.body);
        setHasDraft(true);
      } else {
        const draft = await generateClientUpdate({
          room,
          files: nonFolders,
          tone: selectedTone,
          customNote,
          driveToken,
        });
        setSubject(draft.subject);
        setBody(draft.body);
        setHasDraft(true);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to draft the client update email right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (kind: 'all' | 'subject') => {
    const content = kind === 'subject' ? subject : `Subject: ${subject}\n\n${body}`;
    const ok = await copyLinkToClipboard(content);
    if (ok) {
      setCopiedKey(kind);
      onCopied(kind === 'subject' ? 'email subject' : 'client update email');
      window.setTimeout(() => setCopiedKey(null), 1800);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="client-update-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90dvh] bg-white border border-slate-200 rounded-lg shadow-xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 py-4 sm:py-5 border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-md bg-slate-100 text-slate-700 inline-flex items-center justify-center shrink-0">
              <Mail className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 id="client-update-title" className="text-base font-semibold text-slate-900">
                Client Update Composer
              </h2>
              <p className="text-xs text-slate-500 truncate mt-0.5">
                {getRoomDisplayName(room)}
                {isSample ? ' · Sample AI draft' : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Tone Selector */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-700">Tone</span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {TONE_OPTIONS.map((option) => {
                const isSelected = tone === option.key;
                return (
                  <button
                    key={option.key}
                    type="button"
                    onClick={() => setTone(option.key)}
                    aria-pressed={isSelected}
                    className={`px-3 py-2.5 rounded-md border text-left transition-colors ${
                      isSelected
                        ? 'border-slate-900 bg-slate-50 text-slate-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <p className="text-xs font-semibold text-slate-900">{option.label}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{option.hint}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional personal note */}
          <div>
            <label htmlFor="update-custom-note" className="block text-xs font-medium text-slate-700 mb-1.5">
              Personal Note <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="update-custom-note"
              type="text"
              maxLength={300}
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder="e.g., Looking forward to our Thursday 2pm sync!"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <p className="text-xs text-slate-500">
              Automatically groups your {nonFolders.length} files by Approved, In Review, and Draft status.
            </p>
            <button
              type="button"
              onClick={() => void handleGenerate(tone)}
              disabled={loading || nonFolders.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {loading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : hasDraft ? (
                <RefreshCw className="w-3.5 h-3.5" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>
                {loading ? 'Drafting...' : hasDraft ? 'Regenerate Draft' : 'Generate Draft'}
              </span>
            </button>
          </div>

          {/* Editable Draft Preview */}
          {hasDraft && (
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="update-subject" className="text-xs font-medium text-slate-700">
                    Subject Line
                  </label>
                  <button
                    type="button"
                    onClick={() => void handleCopy('subject')}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900"
                  >
                    {copiedKey === 'subject' ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-700" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        Copy Subject
                      </>
                    )}
                  </button>
                </div>
                <input
                  id="update-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-medium text-slate-900 bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div>
                <label htmlFor="update-body" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Email Body <span className="font-normal text-slate-400">(editable)</span>
                </label>
                <textarea
                  id="update-body"
                  rows={10}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm text-slate-800 leading-relaxed bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 resize-y"
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 px-5 sm:px-6 py-4 bg-slate-50 border-t border-slate-200 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            Close
          </button>
          {hasDraft && (
            <button
              type="button"
              onClick={() => void handleCopy('all')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              {copiedKey === 'all' ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Copied Email
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Subject &amp; Email
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
