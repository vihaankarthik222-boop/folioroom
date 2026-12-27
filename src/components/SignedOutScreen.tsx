import { useState } from 'react';
import { FolderSync, Search, FileText, ShieldCheck, Loader2 } from 'lucide-react';
import { PrivacySecurityModal } from './PrivacySecurityModal';

interface SignedOutScreenProps {
  onSignIn: () => void;
  onLoadSample: () => void;
  isSigningIn: boolean;
  notice: string | null;
}

const LOBBY_IMAGE = '/src/assets/images/deal_room_lobby_1798113738279.jpg';

export function SignedOutScreen({ onSignIn, onLoadSample, isSigningIn, notice }: SignedOutScreenProps) {
  const [imageError, setImageError] = useState(false);
  const [privacyModalTab, setPrivacyModalTab] = useState<'privacy' | 'terms' | null>(null);

  return (
    <div className="min-h-screen bg-[#F6F7F9] flex flex-col lg:flex-row">
      {/* Left Brand & Connect Column */}
      <div className="w-full lg:w-[50%] flex flex-col justify-between px-8 py-10 sm:px-14 lg:px-20 bg-white border-b lg:border-b-0 lg:border-r border-slate-200">
        <div className="flex items-center">
          <span className="text-xl font-bold tracking-tight text-slate-900 font-display whitespace-nowrap">
            FolioRoom
          </span>
        </div>

        <main className="my-14 lg:my-0 max-w-lg">
          <p className="text-xs font-medium text-slate-500 mb-3">
            Google Drive Client Portal
          </p>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 leading-[1.15] [text-wrap:balance] mb-5">
            Every project deliverable, deck, and spec in one calm hub.
          </h1>
          <p className="text-base text-slate-600 leading-relaxed mb-8">
            Anyone with a Google account can sign in to create their own private FolioRoom workspace.
            Connect any Google Drive project folder to automatically organize deliverables,
            presentation decks, specs, and contracts for instant search and preview.
          </p>

          {notice && (
            <div
              role="alert"
              className="mb-6 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {notice}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <button
              type="button"
              onClick={onSignIn}
              disabled={isSigningIn}
              className="gsi-material-button"
            >
              <div className="gsi-material-button-content-wrapper">
                {isSigningIn ? (
                  <Loader2 className="w-4 h-4 animate-spin text-slate-600" />
                ) : (
                  <div className="gsi-material-button-icon">
                    <svg
                      version="1.1"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 48 48"
                      style={{ display: 'block' }}
                      aria-hidden="true"
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                      <path fill="none" d="M0 0h48v48H0z" />
                    </svg>
                  </div>
                )}
                <span>{isSigningIn ? 'Connecting Google Drive...' : 'Sign in with Google'}</span>
              </div>
            </button>

            <button
              type="button"
              onClick={onLoadSample}
              disabled={isSigningIn}
              className="h-[44px] px-5 inline-flex items-center justify-center text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap"
            >
              Load Sample Deal Room
            </button>
          </div>

          <div className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div>
              <FolderSync className="w-4 h-4 text-slate-700 mb-2" aria-hidden="true" />
              <p className="text-sm font-medium text-slate-900">Recursive Sync</p>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Indexes subfolders and updates changed metadata cleanly.
              </p>
            </div>
            <div>
              <Search className="w-4 h-4 text-slate-700 mb-2" aria-hidden="true" />
              <p className="text-sm font-medium text-slate-900">Instant Lookup</p>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Filter indexed decks, specs, and deliverables by path or owner.
              </p>
            </div>
            <div>
              <FileText className="w-4 h-4 text-slate-700 mb-2" aria-hidden="true" />
              <p className="text-sm font-medium text-slate-900">Safe Previews</p>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Inspect Google Docs, Sheets, and Slides directly inside the room.
              </p>
            </div>
          </div>
        </main>

        <footer className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-slate-500 pt-6 border-t border-slate-100 mt-8 lg:mt-0">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
            <span>Read-only Google Drive access. Zero file storage on servers.</span>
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
        </footer>
      </div>

      {/* Right Architectural Visual Column */}
      <div className="w-full lg:w-[50%] relative min-h-[280px] lg:min-h-screen bg-slate-200 overflow-hidden">
        {!imageError ? (
          <img
            src={LOBBY_IMAGE}
            alt="Minimalist architectural boardroom with neatly aligned presentation folios"
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-slate-100 via-slate-200 to-slate-300" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent" />
        <div className="absolute bottom-8 left-8 right-8 sm:bottom-12 sm:left-12 sm:right-12 text-white">
          <p className="text-sm sm:text-base font-medium leading-relaxed max-w-md text-white/95">
            Turn nested Drive folders into structured, client-ready deal rooms without duplicating or
            moving a single source file.
          </p>
          <p className="text-xs text-white/75 mt-3">
            Read-only Google Drive integration · Synced private database index
          </p>
        </div>
      </div>

      <PrivacySecurityModal
        open={privacyModalTab !== null}
        initialTab={privacyModalTab ?? 'privacy'}
        onClose={() => setPrivacyModalTab(null)}
      />
    </div>
  );
}
