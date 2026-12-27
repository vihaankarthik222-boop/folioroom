import { useEffect, useState } from 'react';
import { Trash2, X, ExternalLink, Check, Palette, ImageIcon } from 'lucide-react';
import {
  ROOM_ACCENT_META,
  ROOM_ACCENT_ORDER,
  resolveRoomAccent,
  sanitizeHttpsUrl,
  type DealRoomRecord,
  type RoomAccentColor,
} from '../types/dealRoom';

export interface RoomBrandingUpdate {
  customTitle: string;
  clientName: string;
  description: string;
  accentColor: RoomAccentColor;
  logoUrl: string;
}

interface RoomSettingsModalProps {
  open: boolean;
  room: DealRoomRecord | null;
  isSampleRoom?: boolean;
  onClose: () => void;
  onSave: (branding: RoomBrandingUpdate) => Promise<void>;
  onRequestDelete: () => void;
}

export function RoomSettingsModal({
  open,
  room,
  isSampleRoom = false,
  onClose,
  onSave,
  onRequestDelete,
}: RoomSettingsModalProps) {
  const [customTitle, setCustomTitle] = useState('');
  const [clientName, setClientName] = useState('');
  const [description, setDescription] = useState('');
  const [accentColor, setAccentColor] = useState<RoomAccentColor>('slate');
  const [logoUrl, setLogoUrl] = useState('');
  const [logoPreviewError, setLogoPreviewError] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (room && open) {
      setCustomTitle(room.customTitle ?? '');
      setClientName(room.clientName);
      setDescription(room.description);
      setAccentColor(resolveRoomAccent(room));
      setLogoUrl(room.logoUrl ?? '');
      setLogoPreviewError(false);
      setValidationError(null);
    }
  }, [room, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !room) return null;

  const safeFolderUrl = sanitizeHttpsUrl(room.folderUrl, 500);
  const trimmedLogo = logoUrl.trim();
  const safeLogoUrl = trimmedLogo ? sanitizeHttpsUrl(trimmedLogo, 500) : '';
  const previewAccent = ROOM_ACCENT_META[accentColor];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    if (trimmedLogo && !safeLogoUrl) {
      setValidationError('Please enter a valid https:// image URL for the logo, or leave it blank.');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        customTitle: customTitle.trim(),
        clientName: clientName.trim(),
        description: description.trim(),
        accentColor,
        logoUrl: safeLogoUrl,
      });
      onClose();
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : 'Unable to save room settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="room-settings-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90dvh] bg-white border border-slate-200 rounded-lg shadow-xl flex flex-col overflow-hidden"
      >
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 py-4 sm:py-5 border-b border-slate-200 shrink-0">
          <div className="min-w-0">
            <h2 id="room-settings-title" className="text-base font-semibold text-slate-900">
              Room Settings
            </h2>
            <p className="text-xs text-slate-500 mt-1 truncate">
              Source folder: {room.folderName}
            </p>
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

        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {validationError && (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
            >
              {validationError}
            </div>
          )}

          {/* Live Branding Preview */}
          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-4 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[11px] font-medium text-slate-500">Header Preview</span>
              <span className={`h-1 w-14 rounded-full ${previewAccent.accentBarClass}`} />
            </div>
            <div className="flex items-center gap-3 min-w-0">
              {safeLogoUrl && !logoPreviewError ? (
                <img
                  src={safeLogoUrl}
                  alt="Room logo preview"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoPreviewError(true)}
                  className="w-9 h-9 rounded-md object-contain bg-white border border-slate-200 p-1 shrink-0"
                />
              ) : (
                <div
                  className={`w-9 h-9 rounded-md flex items-center justify-center text-xs font-bold shrink-0 ${previewAccent.softBgClass} ${previewAccent.textClass}`}
                >
                  {(customTitle.trim() || room.folderName).slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className={`text-[11px] font-medium truncate ${previewAccent.textClass}`}>
                  {clientName.trim() || 'Client Project'}
                </p>
                <p className="text-sm font-semibold text-slate-900 truncate">
                  {customTitle.trim() || room.folderName}
                </p>
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="settings-room-title" className="block text-xs font-medium text-slate-700 mb-1.5">
              Deal Room Name
            </label>
            <input
              id="settings-room-title"
              type="text"
              maxLength={120}
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder={room.folderName}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Leave blank to use the Google Drive folder name.
            </p>
          </div>

          <div>
            <label htmlFor="settings-client-name" className="block text-xs font-medium text-slate-700 mb-1.5">
              Client or Account Name
            </label>
            <input
              id="settings-client-name"
              type="text"
              maxLength={120}
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="e.g. Northwind Logistics"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div>
            <span className="flex items-center gap-1.5 text-xs font-medium text-slate-700 mb-2">
              <Palette className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              Accent Color
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {ROOM_ACCENT_ORDER.map((colorKey) => {
                const option = ROOM_ACCENT_META[colorKey];
                const isSelected = accentColor === colorKey;
                return (
                  <button
                    key={colorKey}
                    type="button"
                    onClick={() => setAccentColor(colorKey)}
                    aria-pressed={isSelected}
                    aria-label={`${option.label} accent color`}
                    className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-md border text-xs font-medium transition-colors ${
                      isSelected
                        ? 'border-slate-900 bg-slate-50 text-slate-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded-full inline-flex items-center justify-center ${option.swatchClass}`}
                    >
                      {isSelected && <Check className="w-2.5 h-2.5 text-white" strokeWidth={3} />}
                    </span>
                    <span>{option.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="settings-logo-url" className="flex items-center gap-1.5 text-xs font-medium text-slate-700 mb-1.5">
              <ImageIcon className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              Brand Logo URL <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="settings-logo-url"
              type="url"
              maxLength={500}
              value={logoUrl}
              onChange={(e) => {
                setLogoUrl(e.target.value);
                setLogoPreviewError(false);
                setValidationError(null);
              }}
              placeholder="https://example.com/logo.png"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
            {trimmedLogo && !safeLogoUrl ? (
              <p className="text-[11px] text-amber-700 mt-1">
                Logo URL must start with https://
              </p>
            ) : safeLogoUrl && logoPreviewError ? (
              <p className="text-[11px] text-amber-700 mt-1">
                Could not load image preview from this URL. Please check the link.
              </p>
            ) : (
              <p className="text-[11px] text-slate-500 mt-1">
                Square or horizontal PNG/SVG logo hosted over HTTPS.
              </p>
            )}
          </div>

          <div>
            <label htmlFor="settings-description" className="block text-xs font-medium text-slate-700 mb-1.5">
              Engagement Summary
            </label>
            <textarea
              id="settings-description"
              rows={3}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short summary of project deliverables and milestones"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 resize-none"
            />
          </div>

          {safeFolderUrl && (
            <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span className="font-mono truncate max-w-[260px]">Folder ID: {room.folderId}</span>
              <a
                href={safeFolderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-blue-700 hover:underline whitespace-nowrap shrink-0"
              >
                Open in Drive
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}

          {!isSampleRoom ? (
            <div className="pt-4 mt-2 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                Removing only deletes the local index. Source files in Google Drive are untouched.
              </p>
              <button
                type="button"
                onClick={onRequestDelete}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 border border-red-200 bg-red-50 rounded-md hover:bg-red-100 transition-colors whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove Index
              </button>
            </div>
          ) : (
            <div className="pt-4 mt-2 border-t border-slate-200">
              <p className="text-xs text-slate-500">
                Branding changes in the Sample Deal Room apply immediately for this session only. Connect a Google Drive folder to save settings permanently.
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 px-5 sm:px-6 py-4 bg-slate-50 border-t border-slate-200 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
