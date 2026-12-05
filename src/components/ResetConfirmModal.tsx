import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { resetTournamentApi } from '../api/client.ts';

interface ResetConfirmModalProps {
  open: boolean;
  tournamentName: string;
  onCancel: () => void;
  onResetDone: () => void;
}

export function ResetConfirmModal({
  open,
  tournamentName,
  onCancel,
  onResetDone,
}: ResetConfirmModalProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleConfirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await resetTournamentApi();
      onResetDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset tournament.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-dialog-title"
    >
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">
        <div className="p-6 space-y-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
            <div>
              <h2 id="reset-dialog-title" className="text-base font-bold text-slate-900">
                Reset Tournament?
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                This will clear <span className="font-semibold text-slate-900">{tournamentName}</span>,
                all 31 matches, and all recorded scores from the active tournament file. Download a JSON backup first if you want to keep a copy.
              </p>
            </div>
          </div>

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 bg-slate-50 border-t border-slate-200">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleConfirm}
            className="px-4 py-2 text-xs font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50 cursor-pointer"
          >
            {busy ? 'Resetting...' : 'Confirm Reset'}
          </button>
        </div>
      </div>
    </div>
  );
}
