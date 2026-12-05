import React, { useEffect, useState } from 'react';
import { AlertCircle, Check, Copy, Trophy } from 'lucide-react';
import {
  fetchNetworkInfo,
  useTournamentStream,
  type NetworkInfo,
} from './api/client.ts';
import {
  formatScoringLabel,
  getTournamentProgress,
  type Match,
} from './shared/tournament.ts';
import { SetupScreen } from './components/SetupScreen.tsx';
import { TableControlCard } from './components/TableControlCard.tsx';
import { BracketView } from './components/BracketView.tsx';
import { MatchListAndHistory } from './components/MatchListAndHistory.tsx';
import { MatchEditModal } from './components/MatchEditModal.tsx';
import { DisplayAndBackupPanel } from './components/DisplayAndBackupPanel.tsx';
import { ResetConfirmModal } from './components/ResetConfirmModal.tsx';
import { TvDisplay } from './components/TvDisplay.tsx';

type OperatorTab = 'tables' | 'bracket' | 'matches' | 'display';

export default function App() {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname);
  const isTvRoute = pathname === '/tv' || window.location.search.includes('view=tv');

  const { tournament, setTournament, loading, loadError, connectionStatus } =
    useTournamentStream();

  const [activeTab, setActiveTab] = useState<OperatorTab>('tables');
  const [editingMatch, setEditingMatch] = useState<Match | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [network, setNetwork] = useState<NetworkInfo | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!isTvRoute) {
      fetchNetworkInfo()
        .then(setNetwork)
        .catch(() => {});
    }
  }, [isTvRoute]);

  const navigate = (to: string) => {
    window.history.pushState({}, '', to);
    setPathname(to);
  };

  if (isTvRoute) {
    return (
      <TvDisplay
        tournament={tournament}
        loading={loading}
        loadError={loadError}
        connectionStatus={connectionStatus}
      />
    );
  }

  const primaryTvUrl = network?.lanTvUrls[0] ?? `${window.location.origin}/tv`;

  const copyTvUrl = async () => {
    try {
      await navigator.clipboard.writeText(primaryTvUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard restriction
    }
  };

  const progress = tournament ? getTournamentProgress(tournament) : null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar: 3-zone contract */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigate('/');
            }}
            className="font-display text-2xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            CueMaster Lite
          </a>

          {tournament ? (
            <nav className="flex items-center gap-6 overflow-x-auto text-sm font-medium">
              {(
                [
                  { id: 'tables', label: 'Tables' },
                  { id: 'bracket', label: 'Bracket' },
                  { id: 'matches', label: 'Matches' },
                  { id: 'display', label: 'TV & Backup' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === tab.id
                      ? 'border-emerald-700 text-slate-900 font-semibold'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </nav>
          ) : (
            <div className="hidden sm:block text-sm text-slate-500 whitespace-nowrap">
              32-Player Tournament Control Station
            </div>
          )}

          <div className="flex items-center gap-3 shrink-0">
            <a
              href="/tv"
              onClick={(e) => {
                e.preventDefault();
                navigate('/tv');
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              TV Display
            </a>
          </div>
        </div>
      </header>

      {/* Connection warning if server disconnected */}
      {(loadError || connectionStatus === 'reconnecting') && (
        <div className="bg-amber-50 border-b border-amber-200 px-6 py-2.5">
          <div className="max-w-7xl mx-auto flex items-center gap-2 text-xs text-amber-900 font-medium">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              {loadError ||
                'Reconnecting to local CueMaster server... Keep the server window open.'}
            </span>
          </div>
        </div>
      )}

      <main className="flex-1">
        {loading ? (
          <div className="max-w-7xl mx-auto px-6 py-16 text-center text-sm text-slate-500">
            Loading tournament state...
          </div>
        ) : !tournament ? (
          <SetupScreen onCreated={(t) => setTournament(t)} />
        ) : (
          <div className="max-w-7xl mx-auto px-6 py-6 space-y-6">
            {/* Tournament Summary Strip */}
            <div className="bg-white border border-slate-200 rounded-xl px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-xl font-bold text-slate-900">{tournament.name}</h1>
                  {tournament.champion && (
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-700">
                      <Trophy className="w-4 h-4 text-amber-600" />
                      Champion: {tournament.champion}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  <span>{formatScoringLabel(tournament.scoring)}</span>
                  <span aria-hidden="true">·</span>
                  <span>Stage: {progress?.currentRoundLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular font-semibold text-slate-800">
                    {progress?.completed}/{progress?.total} Matches Completed
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg">
                  <span className="text-xs text-slate-500">Smart TV URL:</span>
                  <span className="font-mono-tabular text-xs font-semibold text-slate-900">
                    {primaryTvUrl}
                  </span>
                  <button
                    type="button"
                    onClick={copyTvUrl}
                    className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setResetOpen(true)}
                  className="px-3.5 py-2 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 whitespace-nowrap cursor-pointer"
                >
                  Reset
                </button>
              </div>
            </div>

            {activeTab === 'tables' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <TableControlCard
                    table={1}
                    tournament={tournament}
                    onUpdated={setTournament}
                  />
                  <TableControlCard
                    table={2}
                    tournament={tournament}
                    onUpdated={setTournament}
                  />
                </div>

                <BracketView
                  tournament={tournament}
                  onSelectMatch={(m) => setEditingMatch(m)}
                />
              </div>
            )}

            {activeTab === 'bracket' && (
              <BracketView
                tournament={tournament}
                onSelectMatch={(m) => setEditingMatch(m)}
              />
            )}

            {activeTab === 'matches' && (
              <MatchListAndHistory
                tournament={tournament}
                onSelectMatch={(m) => setEditingMatch(m)}
              />
            )}

            {activeTab === 'display' && (
              <DisplayAndBackupPanel
                tournament={tournament}
                onRestored={setTournament}
                onRequestReset={() => setResetOpen(true)}
              />
            )}
          </div>
        )}
      </main>

      {tournament && (
        <MatchEditModal
          match={editingMatch}
          tournament={tournament}
          onClose={() => setEditingMatch(null)}
          onUpdated={setTournament}
        />
      )}

      {tournament && (
        <ResetConfirmModal
          open={resetOpen}
          tournamentName={tournament.name}
          onCancel={() => setResetOpen(false)}
          onResetDone={() => {
            setResetOpen(false);
            setTournament(null);
            setActiveTab('tables');
          }}
        />
      )}
    </div>
  );
}
