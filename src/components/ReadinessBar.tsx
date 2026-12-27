import { Mail, CheckCircle2, Clock, FileEdit } from 'lucide-react';
import {
  resolveReviewStatus,
  type IndexedFileRecord,
  type ReviewStatus,
} from '../types/dealRoom';

interface ReadinessBarProps {
  files: IndexedFileRecord[];
  activeStatusFilter: 'all' | ReviewStatus;
  onChangeStatusFilter: (next: 'all' | ReviewStatus) => void;
  clientPreviewMode: boolean;
  onOpenClientUpdate: () => void;
}

export function ReadinessBar({
  files,
  activeStatusFilter,
  onChangeStatusFilter,
  clientPreviewMode,
  onOpenClientUpdate,
}: ReadinessBarProps) {
  const nonFolders = files.filter((f) => !f.isFolder);
  if (nonFolders.length === 0) return null;

  let approved = 0;
  let inReview = 0;
  let draft = 0;
  for (const file of nonFolders) {
    const status = resolveReviewStatus(file);
    if (status === 'approved') approved++;
    else if (status === 'in_review') inReview++;
    else draft++;
  }

  const total = nonFolders.length;
  const approvedPct = Math.round((approved / total) * 100);

  const toggleFilter = (target: ReviewStatus) => {
    onChangeStatusFilter(activeStatusFilter === target ? 'all' : target);
  };

  return (
    <section
      aria-label="Deliverable approval readiness"
      className="bg-white border border-slate-200 rounded-lg px-4 sm:px-5 py-3.5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 min-w-0">
          <span className="text-xs font-semibold text-slate-900 whitespace-nowrap">
            Sign-Off Readiness
          </span>
          <span className="text-xs font-mono font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
            {approvedPct}% approved
          </span>
          <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap">
            ({approved} of {total} files)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => toggleFilter('approved')}
            aria-pressed={activeStatusFilter === 'approved'}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap ${
              activeStatusFilter === 'approved'
                ? 'bg-emerald-700 text-white border-emerald-700'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
            }`}
          >
            <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>Approved</span>
            <span className="font-mono tabular-nums opacity-80">{approved}</span>
          </button>

          <button
            type="button"
            onClick={() => toggleFilter('in_review')}
            aria-pressed={activeStatusFilter === 'in_review'}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap ${
              activeStatusFilter === 'in_review'
                ? 'bg-amber-700 text-white border-amber-700'
                : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
            }`}
          >
            <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>In Review</span>
            <span className="font-mono tabular-nums opacity-80">{inReview}</span>
          </button>

          <button
            type="button"
            onClick={() => toggleFilter('draft')}
            aria-pressed={activeStatusFilter === 'draft'}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap ${
              activeStatusFilter === 'draft'
                ? 'bg-slate-800 text-white border-slate-800'
                : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200/70'
            }`}
          >
            <FileEdit className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>Draft</span>
            <span className="font-mono tabular-nums opacity-80">{draft}</span>
          </button>

          {!clientPreviewMode && (
            <button
              type="button"
              onClick={onOpenClientUpdate}
              className="inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Mail className="w-3 h-3 shrink-0" aria-hidden="true" />
              Draft Client Update
            </button>
          )}
        </div>
      </div>

      {/* Interactive Segmented Progress Bar */}
      <div
        className="h-2 w-full rounded-full bg-slate-100 overflow-hidden flex gap-0.5"
        role="img"
        aria-label={`${approved} approved, ${inReview} in review, ${draft} draft`}
      >
        {approved > 0 && (
          <button
            type="button"
            onClick={() => toggleFilter('approved')}
            aria-label={`Filter ${approved} approved files`}
            style={{ flexGrow: approved }}
            className={`h-full bg-emerald-600 transition-opacity ${
              activeStatusFilter !== 'all' && activeStatusFilter !== 'approved'
                ? 'opacity-30'
                : 'hover:opacity-85'
            }`}
          />
        )}
        {inReview > 0 && (
          <button
            type="button"
            onClick={() => toggleFilter('in_review')}
            aria-label={`Filter ${inReview} files in review`}
            style={{ flexGrow: inReview }}
            className={`h-full bg-amber-500 transition-opacity ${
              activeStatusFilter !== 'all' && activeStatusFilter !== 'in_review'
                ? 'opacity-30'
                : 'hover:opacity-85'
            }`}
          />
        )}
        {draft > 0 && (
          <button
            type="button"
            onClick={() => toggleFilter('draft')}
            aria-label={`Filter ${draft} draft files`}
            style={{ flexGrow: draft }}
            className={`h-full bg-slate-400 transition-opacity ${
              activeStatusFilter !== 'all' && activeStatusFilter !== 'draft'
                ? 'opacity-30'
                : 'hover:opacity-85'
            }`}
          />
        )}
      </div>
    </section>
  );
}
