import { useState } from 'react';
import {
  Folder,
  FileText,
  Presentation,
  FileSpreadsheet,
  FileCheck2,
  Image as ImageIcon,
  FileCode2,
  File,
} from 'lucide-react';
import { CATEGORY_META, type IndexedFileRecord } from '../types/dealRoom';

interface FileIconProps {
  file: Pick<IndexedFileRecord, 'isFolder' | 'mimeType' | 'category' | 'extension'>;
  className?: string;
}

export function FileGlyph({ file, className = 'w-5 h-5' }: FileIconProps) {
  if (file.isFolder) return <Folder className={className} />;
  if (file.category === 'deck' || file.mimeType === 'application/vnd.google-apps.presentation') {
    return <Presentation className={className} />;
  }
  if (file.category === 'spreadsheet' || file.mimeType === 'application/vnd.google-apps.spreadsheet') {
    return <FileSpreadsheet className={className} />;
  }
  if (file.category === 'contract') {
    return <FileCheck2 className={className} />;
  }
  if (file.category === 'media' || file.mimeType.startsWith('image/') || file.mimeType.startsWith('video/')) {
    return <ImageIcon className={className} />;
  }
  if (file.category === 'spec') {
    return <FileCode2 className={className} />;
  }
  if (file.category === 'deliverable' || file.mimeType === 'application/vnd.google-apps.document') {
    return <FileText className={className} />;
  }
  return <File className={className} />;
}

interface CardPreviewProps {
  file: IndexedFileRecord;
}

export function FileCardPreview({ file }: CardPreviewProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const meta = CATEGORY_META[file.category];

  if (file.isFolder) {
    return (
      <div className="h-28 w-full bg-slate-50 border-b border-slate-200/80 flex items-center justify-center relative">
        <div className="flex flex-col items-center gap-1.5 text-slate-500">
          <Folder className="w-8 h-8 stroke-[1.5]" />
          <span className="text-[11px] font-medium text-slate-500">Subfolder</span>
        </div>
      </div>
    );
  }

  if (file.thumbnailLink && !imgFailed) {
    return (
      <div className="h-28 w-full bg-slate-100 border-b border-slate-200/80 overflow-hidden relative">
        <img
          src={file.thumbnailLink}
          alt={file.name}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover object-top transition-transform duration-200 group-hover:scale-[1.02]"
        />
      </div>
    );
  }

  return (
    <div
      className={`h-28 w-full border-b border-slate-200/80 flex items-center justify-center ${meta.tintBg} ${meta.tintText}`}
    >
      <div className="flex flex-col items-center gap-1.5">
        <FileGlyph file={file} className="w-7 h-7 stroke-[1.6]" />
        <span className="text-[11px] font-mono font-medium uppercase tracking-wider opacity-80">
          {file.extension || meta.shortLabel}
        </span>
      </div>
    </div>
  );
}
