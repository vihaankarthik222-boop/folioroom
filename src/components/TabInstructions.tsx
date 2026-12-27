import { ChevronDown, ChevronUp, FolderPlus, RefreshCw, BookOpen } from 'lucide-react';
import { CATEGORY_META, type FileCategory } from '../types/dealRoom';

export type PortalTab = 'home' | 'all' | 'pinned' | 'history' | FileCategory;

interface TabInstructionsProps {
  activeTab: Exclude<PortalTab, 'home'>;
  hasDriveToken: boolean;
  hasRooms: boolean;
  expanded: boolean;
  onToggleExpanded: () => void;
  onConnectFolder: () => void;
  onReconnectDrive: () => void;
}

function getTabTip(tab: Exclude<PortalTab, 'home'>): { title: string; tip: string } {
  if (tab === 'all') {
    return {
      title: 'All Files Guide',
      tip: 'Click any subfolder to drill into the original Drive hierarchy, switch between Grid and Table views, or use search to filter across every subfolder at once.',
    };
  }
  if (tab === 'pinned') {
    return {
      title: 'Pinned Highlights Guide',
      tip: 'Click the pin icon on any card, table row, or inside the file preview drawer to bookmark key client milestones here. Pins persist across every future Drive re-sync.',
    };
  }
  if (tab === 'history') {
    return {
      title: 'Sync History Guide',
      tip: 'Every time you sync a project folder, FolioRoom records how many files were indexed, added, updated, or removed along with sync duration. Click Run Sync Now to refresh.',
    };
  }
  const meta = CATEGORY_META[tab];
  return {
    title: `${meta.label} Guide`,
    tip: `Files are automatically sorted into ${meta.label} (${meta.description.toLowerCase()}). Open any file to manually reassign its category from the preview drawer—manual overrides are preserved during re-syncs.`,
  };
}

export function TabInstructions({
  activeTab,
  hasDriveToken,
  hasRooms,
  expanded,
  onToggleExpanded,
  onConnectFolder,
  onReconnectDrive,
}: TabInstructionsProps) {
  const { title, tip } = getTabTip(activeTab);

  return (
    <section
      aria-label="Setup and usage instructions"
      className="bg-white border border-slate-200 rounded-lg overflow-hidden"
    >
      <div className="flex items-center justify-between gap-4 px-5 py-3 bg-slate-50/80 border-b border-slate-200/80">
        <div className="flex items-center gap-2.5 min-w-0">
          <BookOpen className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
          <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <h2 className="text-xs font-semibold text-slate-900 whitespace-nowrap">
              Setup &amp; Usage Instructions
            </h2>
            <span className="text-slate-300 hidden sm:inline" aria-hidden="true">·</span>
            <span className="text-xs text-slate-500 truncate">{title}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleExpanded}
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
        >
          <span>{expanded ? 'Hide' : 'Show'}</span>
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {expanded && (
        <div className="p-5 space-y-5">
          <p className="text-sm text-slate-600 leading-relaxed">{tip}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pt-4 border-t border-slate-100">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-900">01. Enable Google Drive</p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Allow pop-ups and grant read-only Google Drive access when signing in. If your session expires after reloading, click Reconnect Drive.
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-900">02. Connect a Project Folder</p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Click Connect Folder to browse My Drive and Shared Drives—or paste any Drive folder URL or ID—plus optional client details.
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-900">03. Organize &amp; Preview</p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Click any file to open the preview drawer for Google Docs, Sheets, Slides, text, and thumbnails. Pin or re-categorize items anytime.
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-900">04. Keep Your Index Fresh</p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Click Sync Now after teammates upload changes in Drive. FolioRoom indexes up to 500 items across 6 subfolder levels and logs every run.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-100">
            <p className="text-xs text-slate-500">
              Read-only access: FolioRoom never edits, moves, or deletes your original Google Drive files. Removing an index only deletes it inside FolioRoom.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              {!hasDriveToken && (
                <button
                  type="button"
                  onClick={onReconnectDrive}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-md hover:bg-amber-100 transition-colors whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Reconnect Drive
                </button>
              )}
              {!hasRooms && (
                <button
                  type="button"
                  onClick={onConnectFolder}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  Connect Folder
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
