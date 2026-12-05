import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Monitor, RefreshCw, Trash2, Upload, AlertCircle } from 'lucide-react';
import {
  fetchNetworkInfo,
  restoreTournamentApi,
  type NetworkInfo,
} from '../api/client.ts';
import type { TournamentState } from '../shared/tournament.ts';

interface DisplayAndBackupPanelProps {
  tournament: TournamentState;
  onRestored: (t: TournamentState) => void;
  onRequestReset: () => void;
}

export function DisplayAndBackupPanel({
  tournament,
  onRestored,
  onRequestReset,
}: DisplayAndBackupPanelProps) {
  const [network, setNetwork] = useState<NetworkInfo | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadNetwork = async () => {
    try {
      const info = await fetchNetworkInfo();
      setNetwork(info);
    } catch {
      // Ignore transient lookup failure
    }
  };

  useEffect(() => {
    void loadNetwork();
  }, []);

  const handleCopy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      setTimeout(() => setCopiedUrl(null), 2000);
    } catch {
      setError('Clipboard permission denied. Copy the URL manually from the box.');
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setSuccess(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const restored = await restoreTournamentApi(parsed);
      onRestored(restored);
      setSuccess(`Restored tournament "${restored.name}" from ${file.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to restore backup JSON.');
    } finally {
      e.target.value = '';
    }
  };

  const primaryTvUrl = network?.lanTvUrls[0] ?? `${window.location.origin}/tv`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Monitor className="w-5 h-5 text-slate-700" />
              Smart TV & HDMI Display Addresses
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Open the spectator scoreboard on your 60-inch TV over Wi-Fi or via HDMI full-screen.
            </p>
          </div>
          <button
            type="button"
            onClick={loadNetwork}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh IP
          </button>
        </div>

        <div className="space-y-4">
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
            <p className="text-xs font-semibold text-slate-700">
              Method 1: Smart TV Browser (Same Wi-Fi Network)
            </p>
            {network && network.lanTvUrls.length > 0 ? (
              <div className="space-y-2">
                {network.lanTvUrls.map((url) => (
                  <div key={url} className="flex items-center justify-between gap-2 bg-white border border-slate-300 rounded-md px-3 py-2">
                    <span className="font-mono-tabular text-sm font-semibold text-slate-900 truncate">
                      {url}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(url)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 rounded hover:bg-slate-200 shrink-0 cursor-pointer"
                    >
                      {copiedUrl === url ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-700" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 bg-white border border-slate-300 rounded-md px-3 py-2">
                <span className="font-mono-tabular text-sm font-semibold text-slate-900 truncate">
                  {primaryTvUrl}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(primaryTvUrl)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 rounded hover:bg-slate-200 shrink-0 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy
                </button>
              </div>
            )}
            <p className="text-xs text-slate-500">
              Ensure Windows Firewall allows Node.js on Private networks (port {network?.port ?? 3000}).
            </p>
          </div>

          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
            <p className="text-xs font-semibold text-slate-700">
              Method 2: HDMI Cable (Extended Display from Laptop)
            </p>
            <p className="text-xs text-slate-600">
              Drag a second browser window onto the HDMI TV screen, open the spectator page below, and press <span className="font-mono-tabular font-semibold">F11</span> (or click Fullscreen on the TV page).
            </p>
            <div className="flex items-center justify-between gap-3">
              <span className="font-mono-tabular text-xs text-slate-700">
                {network?.localTvUrl ?? `${window.location.origin}/tv`}
              </span>
              <a
                href="/tv"
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap"
              >
                Switch to TV View
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="pb-4 border-b border-slate-200">
          <h2 className="text-lg font-bold text-slate-900">Data Persistence, Backup & Reset</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Every score change is automatically saved to local JSON on the laptop.
          </p>
        </div>

        <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5 text-xs">
          <p className="font-semibold text-slate-800">Local Auto-Save File</p>
          <p className="font-mono-tabular text-slate-700 break-all">
            {network?.dataFilePath ?? 'data/tournament.json'}
          </p>
          <p className="text-slate-500">
            To create a manual copy, download a JSON backup below or copy that file to a USB drive.
          </p>
        </div>

        {error && (
          <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 font-medium">
            {success}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <a
            href="/api/tournament/backup"
            download
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Download Backup JSON
          </a>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleRestoreFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Restore Backup File
          </button>
        </div>

        <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-900">Reset Tournament</p>
            <p className="text-xs text-slate-500">
              Clears "{tournament.name}" and returns to the 32-player setup screen.
            </p>
          </div>
          <button
            type="button"
            onClick={onRequestReset}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Reset Tournament
          </button>
        </div>
      </section>
    </div>
  );
}
