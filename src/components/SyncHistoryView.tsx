import { CheckCircle2, XCircle, RefreshCw } from 'lucide-react';
import { formatAbsoluteDate, type SyncRunRecord } from '../types/dealRoom';

interface SyncHistoryViewProps {
  runs: SyncRunRecord[];
  loading: boolean;
  onSyncNow: () => void;
  isSyncing: boolean;
  hasDriveToken: boolean;
}

export function SyncHistoryView({
  runs,
  loading,
  onSyncNow,
  isSyncing,
  hasDriveToken,
}: SyncHistoryViewProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Sync History</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Recorded indexing runs between Google Drive and your workspace database.
          </p>
        </div>
        <button
          type="button"
          onClick={onSyncNow}
          disabled={isSyncing || !hasDriveToken}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors disabled:opacity-50 whitespace-nowrap"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
          Run Sync Now
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((idx) => (
              <div key={idx} className="h-10 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : runs.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No sync runs recorded yet for this deal room.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                <tr>
                  <th className="px-4 py-3">Completed</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Indexed</th>
                  <th className="px-4 py-3 text-right">Added</th>
                  <th className="px-4 py-3 text-right">Updated</th>
                  <th className="px-4 py-3 text-right">Removed</th>
                  <th className="px-4 py-3 text-right">Duration</th>
                  <th className="px-4 py-3">Initiated By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {runs.map((run) => (
                  <tr key={run.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-3 text-slate-900 whitespace-nowrap tabular-nums">
                      {formatAbsoluteDate(run.createdAt)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {run.status === 'completed' ? (
                        <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium text-xs">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Completed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-red-700 font-medium text-xs">
                          <XCircle className="w-3.5 h-3.5" />
                          Failed
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                      {run.filesIndexed}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                      +{run.addedCount}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                      {run.updatedCount}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                      -{run.removedCount}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-500 tabular-nums">
                      {(run.durationMs / 1000).toFixed(2)}s
                    </td>
                    <td className="px-4 py-3 text-slate-600 text-xs whitespace-nowrap">
                      {run.syncedBy}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
