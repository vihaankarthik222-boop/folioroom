import { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Lock,
  Database,
  KeyRound,
  Users,
  Trash2,
  X,
  FileText,
} from 'lucide-react';

interface PrivacySecurityModalProps {
  open: boolean;
  initialTab?: 'privacy' | 'terms';
  onClose: () => void;
}

export function PrivacySecurityModal({
  open,
  initialTab = 'privacy',
  onClose,
}: PrivacySecurityModalProps) {
  const [activeTab, setActiveTab] = useState<'privacy' | 'terms'>(initialTab);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90dvh] bg-white border border-slate-200 rounded-lg shadow-xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 py-4 sm:py-5 border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-md bg-slate-100 text-slate-700 shrink-0">
              {activeTab === 'privacy' ? (
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              ) : (
                <FileText className="w-4 h-4" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0">
              <h2 id="privacy-modal-title" className="text-base font-semibold text-slate-900">
                Privacy, Security &amp; Terms
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                How FolioRoom protects your Google Drive data and account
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

        {/* Segmented Tab Bar */}
        <div className="px-5 sm:px-6 pt-3 border-b border-slate-200 bg-slate-50/60 flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('privacy')}
            className={`px-3.5 py-2 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'privacy'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Privacy &amp; Security
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('terms')}
            className={`px-3.5 py-2 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'terms'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Terms of Use
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5 text-sm text-slate-600 leading-relaxed">
          {activeTab === 'privacy' ? (
            <>
              <div className="rounded-md border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-900 leading-relaxed">
                FolioRoom connects with <strong>read-only</strong> Google Drive permissions (
                <code className="font-mono text-[11px] bg-emerald-100/80 px-1 py-0.5 rounded">
                  drive.readonly
                </code>
                ). Your files are never modified, moved, deleted, or copied to our servers.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-md border border-slate-200 p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-slate-900 font-medium text-xs">
                    <Lock className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
                    Read-Only Drive Access
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    We only request permission to view folders and file metadata so you can organize
                    and preview project deliverables. Write or delete scopes are never requested.
                  </p>
                </div>

                <div className="rounded-md border border-slate-200 p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-slate-900 font-medium text-xs">
                    <KeyRound className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
                    Session-Only Memory Tokens
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Your Google OAuth access token stays strictly in temporary browser memory for
                    your active session. It is never stored in localStorage, sessionStorage, or our
                    database.
                  </p>
                </div>

                <div className="rounded-md border border-slate-200 p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-slate-900 font-medium text-xs">
                    <Database className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
                    Metadata Only — Zero File Storage
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Only lightweight metadata (file name, folder path, type, size, modified date,
                    and Google Drive link) is indexed. Original decks, specs, and contracts stay in
                    Google Drive.
                  </p>
                </div>

                <div className="rounded-md border border-slate-200 p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-slate-900 font-medium text-xs">
                    <Users className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
                    Strict Per-Account Isolation
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Every deal room and indexed file record is isolated to the authenticated Google
                    account that created it. Other users cannot view or alter your workspace data.
                  </p>
                </div>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-slate-200">
                <h3 className="text-xs font-semibold text-slate-900">
                  Data Handling &amp; User Control
                </h3>
                <ul className="space-y-2 text-xs text-slate-600 list-disc pl-4">
                  <li>
                    <strong>On-Demand Previews:</strong> When you open a file preview, content is
                    fetched directly through your active session token and is not persisted on disk
                    or in our database.
                  </li>
                  <li>
                    <strong>Optional AI Brief &amp; Q&amp;A:</strong> Only when you click Generate
                    Summary or ask a question are indexed file metadata and brief text excerpts
                    processed ephemerally by our AI service to produce your answer; they are not
                    saved on our servers.
                  </li>
                  <li>
                    <strong>No Data Selling or Ads:</strong> Information obtained from Google APIs is
                    never sold, used for advertising, or shared with third-party data brokers.
                  </li>
                  <li>
                    <strong>One-Click Removal:</strong> Removing a room in{' '}
                    <span className="font-medium text-slate-800">Room Settings</span> permanently
                    deletes its indexed metadata and sync history without affecting your Drive files.
                  </li>
                  <li>
                    <strong>Revoking Access:</strong> You can sign out anytime to clear your active
                    session token, or revoke FolioRoom&apos;s access from your Google Account
                    security settings.
                  </li>
                </ul>
              </div>

              <div className="flex items-start gap-2.5 rounded-md bg-slate-50 border border-slate-200 px-3.5 py-3 text-xs text-slate-600">
                <Trash2 className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Custom deal room branding (such as a room title, client name, accent color, or
                  optional HTTPS logo URL) is stored solely inside your private room record and can
                  be cleared or deleted whenever you choose.
                </span>
              </div>
            </>
          ) : (
            <div className="space-y-4 text-xs text-slate-600 leading-relaxed">
              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-slate-900">1. Using FolioRoom</h3>
                <p>
                  FolioRoom organizes Google Drive folders that you explicitly authorize into
                  searchable client deal-room hubs. By signing in with Google, you confirm you have
                  permission to view and organize the folders you choose to index.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-slate-900">2. Google Drive Permissions</h3>
                <p>
                  Source file sharing and access permissions remain governed entirely by Google
                  Drive. Copying or sharing a file link from FolioRoom does not change who is
                  permitted to open that file inside Google Drive.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-slate-900">
                  3. Custom Branding &amp; External Assets
                </h3>
                <p>
                  If you add a custom logo URL in Room Settings, please use an HTTPS image URL that
                  you own or have permission to display. FolioRoom does not host or re-distribute
                  external logo images.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-slate-900">4. Service Availability</h3>
                <p>
                  FolioRoom is provided &ldquo;as is&rdquo; without warranties of uninterrupted
                  availability. Always maintain your authoritative project files inside Google Drive,
                  since FolioRoom stores only a searchable index of metadata.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-slate-900">5. Google API Compliance</h3>
                <p>
                  FolioRoom&apos;s use and transfer of information received from Google APIs adheres
                  to the Google API Services User Data Policy, including the Limited Use
                  requirements.
                </p>
              </section>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-200 shrink-0">
          <span className="text-[11px] text-slate-500">
            Scope: <span className="font-mono">drive.readonly</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
