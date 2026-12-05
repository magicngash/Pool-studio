import React, { useEffect, useState } from 'react';
import { Maximize2, Minimize2, Trophy } from 'lucide-react';
import {
  ROUND_LABELS,
  ROUND_ORDER,
  formatScoringLabel,
  getTableSpotlightMatch,
  getTournamentProgress,
  getUpcomingReadyMatches,
  type Match,
  type TournamentState,
} from '../shared/tournament.ts';
import type { StreamConnectionStatus } from '../api/client.ts';

interface TvDisplayProps {
  tournament: TournamentState | null;
  loading: boolean;
  loadError: string | null;
  connectionStatus: StreamConnectionStatus;
}

function TableScoreboardCard({
  table,
  match,
}: {
  table: 1 | 2;
  match: Match | null;
}) {
  const isLive = match?.status === 'in_progress';

  return (
    <div
      className={`flex flex-col justify-between bg-[#101720] border rounded-2xl p-6 xl:p-8 h-full ${
        isLive ? 'border-emerald-500/70' : 'border-slate-800'
      }`}
    >
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-800/90">
        <div className="flex items-baseline gap-4">
          <span className="font-display text-3xl xl:text-4xl font-bold tracking-wide text-white uppercase">
            Table {table}
          </span>
          {match && (
            <span className="text-base xl:text-lg font-medium text-slate-300">
              Match #{match.matchNumber} · {match.roundLabel}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {isLive && (
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" aria-hidden="true" />
          )}
          <span
            className={`text-sm xl:text-base font-bold tracking-wider uppercase ${
              isLive ? 'text-emerald-400' : match ? 'text-amber-400' : 'text-slate-500'
            }`}
          >
            {isLive ? 'In Play' : match ? 'Next Up' : 'Table Open'}
          </span>
        </div>
      </div>

      {!match ? (
        <div className="flex-1 flex flex-col items-center justify-center py-8 text-center">
          <p className="font-display text-3xl xl:text-4xl font-semibold text-slate-400 tracking-wide">
            Awaiting Next Match
          </p>
          <p className="mt-2 text-base text-slate-500">
            Waiting for preceding round winners to be confirmed.
          </p>
        </div>
      ) : (
        <div className="flex-1 flex flex-col justify-center gap-4 py-4">
          {[
            { name: match.player1 ?? 'TBD', score: match.score1 },
            { name: match.player2 ?? 'TBD', score: match.score2 },
          ].map((player, idx) => (
            <div
              key={`${match.id}-p${idx}`}
              className="flex items-center justify-between gap-6 px-6 py-5 xl:py-6 bg-[#0A0F16] border border-slate-800/80 rounded-xl"
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs xl:text-sm font-semibold uppercase tracking-widest text-slate-400">
                  Player {idx + 1}
                </p>
                <p className="mt-1 font-display text-4xl xl:text-5xl font-bold text-white tracking-tight truncate">
                  {player.name}
                </p>
              </div>
              <div className="shrink-0 pl-4 border-l border-slate-800 min-w-[96px] xl:min-w-[120px] text-right">
                <span className="font-mono-tabular text-6xl xl:text-7xl font-bold text-white leading-none">
                  {player.score}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function TvDisplay({
  tournament,
  loading,
  loadError,
  connectionStatus,
}: TvDisplayProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fsError, setFsError] = useState<string | null>(null);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    setFsError(null);
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      setFsError('Press F11 in your browser to toggle full-screen mode.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen w-full bg-[#080C10] text-slate-100 flex items-center justify-center p-8">
        <p className="font-display text-3xl tracking-wide text-slate-300">
          Connecting to CueMaster Live Scoreboard...
        </p>
      </div>
    );
  }

  if (!tournament) {
    return (
      <div className="min-h-screen w-full bg-[#080C10] text-slate-100 flex flex-col justify-between p-10">
        <header className="flex items-center justify-between border-b border-slate-800 pb-6">
          <span className="font-display text-4xl font-bold tracking-wide text-white uppercase">
            CueMaster Lite
          </span>
          <div className="flex items-center gap-4">
            <span className="text-sm font-semibold uppercase tracking-wider text-emerald-400">
              {connectionStatus === 'live' ? 'Live Connected' : 'Connecting'}
            </span>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-200 bg-slate-800 rounded-lg hover:bg-slate-700 cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen (F11)'}
            </button>
          </div>
        </header>

        <main className="flex-1 flex flex-col items-center justify-center text-center max-w-2xl mx-auto space-y-4">
          <h1 className="font-display text-5xl font-bold text-white tracking-wide">
            Waiting for Tournament Setup
          </h1>
          <p className="text-xl text-slate-400">
            No active 32-player tournament is running yet. Create the tournament on the laptop operator dashboard and this screen will update automatically.
          </p>
          {loadError && (
            <p className="text-base text-red-400 font-medium pt-2">{loadError}</p>
          )}
        </main>

        <footer className="text-center text-sm text-slate-500">
          Spectator Scoreboard Display · 16:9 Full HD
        </footer>
      </div>
    );
  }

  const progress = getTournamentProgress(tournament);
  const table1Match = getTableSpotlightMatch(tournament, 1);
  const table2Match = getTableSpotlightMatch(tournament, 2);

  const spotlightIds = [table1Match?.id, table2Match?.id].filter(Boolean) as string[];
  const upcomingMatches = getUpcomingReadyMatches(tournament, spotlightIds).slice(0, 6);

  const completedMatches = tournament.matches
    .filter((m) => m.status === 'completed')
    .sort((a, b) => {
      if (a.completedAt && b.completedAt) {
        return b.completedAt.localeCompare(a.completedAt);
      }
      return b.matchNumber - a.matchNumber;
    })
    .slice(0, 6);

  const pct = Math.round((progress.completed / progress.total) * 100);

  return (
    <div className="min-h-screen xl:h-screen w-full bg-[#080C10] text-slate-100 flex flex-col justify-between p-6 xl:p-8 xl:overflow-hidden select-none">
      {/* Top Broadcast Header */}
      <header className="flex flex-wrap items-center justify-between gap-6 pb-4 border-b border-slate-800 shrink-0">
        <div className="flex flex-wrap items-baseline gap-4 min-w-0">
          <h1 className="font-display text-3xl xl:text-5xl font-bold text-white tracking-wide truncate">
            {tournament.name}
          </h1>
          <span className="text-base xl:text-xl font-medium text-slate-400 whitespace-nowrap">
            {formatScoringLabel(tournament.scoring)}
          </span>
        </div>

        <div className="flex items-center gap-6 shrink-0">
          <div className="text-right">
            <p className="text-xs xl:text-sm font-semibold uppercase tracking-wider text-slate-400">
              Current Stage
            </p>
            <p className="font-display text-2xl xl:text-3xl font-bold text-white tracking-wide">
              {progress.currentRoundLabel}
            </p>
          </div>

          <div className="pl-6 border-l border-slate-800 text-right">
            <p className="text-xs xl:text-sm font-semibold uppercase tracking-wider text-slate-400">
              Progress
            </p>
            <p className="font-mono-tabular text-xl xl:text-2xl font-bold text-white">
              {progress.completed} / {progress.total}{' '}
              <span className="text-slate-400 text-base">({pct}%)</span>
            </p>
          </div>

          <div className="pl-6 border-l border-slate-800 flex items-center gap-3">
            <div className="flex items-center gap-2">
              <span
                className={`w-3 h-3 rounded-full ${
                  connectionStatus === 'live'
                    ? 'bg-emerald-400'
                    : connectionStatus === 'reconnecting'
                    ? 'bg-amber-400'
                    : 'bg-red-500'
                }`}
                aria-hidden="true"
              />
              <span
                className={`text-sm xl:text-base font-bold uppercase tracking-wider ${
                  connectionStatus === 'live'
                    ? 'text-emerald-400'
                    : connectionStatus === 'reconnecting'
                    ? 'text-amber-400'
                    : 'text-red-400'
                }`}
              >
                {connectionStatus === 'live'
                  ? 'Live'
                  : connectionStatus === 'reconnecting'
                  ? 'Reconnecting'
                  : 'Disconnected'}
              </span>
            </div>

            {!isFullscreen && (
              <button
                type="button"
                onClick={toggleFullscreen}
                title="Enter Fullscreen for HDMI / TV"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-300 bg-slate-900 border border-slate-700 rounded-lg hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                Fullscreen
              </button>
            )}
          </div>
        </div>
      </header>

      {(connectionStatus !== 'live' || loadError || fsError) && (
        <div className="mt-3 px-4 py-2 bg-amber-950/70 border border-amber-700/60 rounded-lg text-sm text-amber-200 flex items-center justify-between shrink-0">
          <span>
            {fsError ||
              loadError ||
              'Connection to laptop server interrupted. Reconnecting automatically...'}
          </span>
        </div>
      )}

      {/* Champion Banner */}
      {tournament.champion && (
        <div className="mt-4 px-8 py-5 bg-[#171206] border border-amber-500/70 rounded-2xl flex items-center justify-between gap-6 shrink-0">
          <div className="flex items-center gap-5">
            <Trophy className="w-12 h-12 text-amber-400 shrink-0" />
            <div>
              <p className="text-sm font-bold uppercase tracking-widest text-amber-400">
                Tournament Champion
              </p>
              <p className="font-display text-4xl xl:text-5xl font-bold text-white tracking-wide">
                {tournament.champion}
              </p>
            </div>
          </div>
          <p className="text-lg font-medium text-amber-200">
            32-Player Single Elimination Winner
          </p>
        </div>
      )}

      {/* Main Focal Scoreboards: Table 1 & Table 2 */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-6 py-5 min-h-0">
        <TableScoreboardCard table={1} match={table1Match} />
        <TableScoreboardCard table={2} match={table2Match} />
      </main>

      {/* Lower Broadcast Strip: Upcoming, Completed, and Round Summary */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-4 border-t border-slate-800 shrink-0">
        <div className="lg:col-span-5 bg-[#101720] border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-800">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300">
              Upcoming Matches
            </h2>
            <span className="text-xs text-slate-500">Queued</span>
          </div>
          {upcomingMatches.length === 0 ? (
            <p className="text-sm text-slate-500 py-3">
              {tournament.champion ? 'All matches completed.' : 'No additional ready matches queued.'}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
              {upcomingMatches.map((m) => (
                <div
                  key={`up-${m.id}`}
                  className="flex items-center justify-between gap-2 text-sm py-1 border-b border-slate-800/50 last:border-0"
                >
                  <span className="text-slate-200 font-medium truncate">
                    {m.player1} <span className="text-slate-500">vs</span> {m.player2}
                  </span>
                  <span className="font-mono-tabular text-xs font-semibold text-slate-400 shrink-0">
                    T{m.table} · M{m.matchNumber}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-4 bg-[#101720] border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-800">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300">
              Recent Completed Matches
            </h2>
            <span className="text-xs font-mono-tabular text-slate-500">
              {progress.completed} Total
            </span>
          </div>
          {completedMatches.length === 0 ? (
            <p className="text-sm text-slate-500 py-3">No completed matches yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
              {completedMatches.map((m) => (
                <div
                  key={`done-${m.id}`}
                  className="flex items-center justify-between gap-2 text-sm py-1 border-b border-slate-800/50 last:border-0"
                >
                  <span className="text-slate-200 truncate">
                    <span className="font-semibold text-emerald-400">{m.winner}</span>{' '}
                    <span className="text-slate-500">
                      def. {m.winner === m.player1 ? m.player2 : m.player1}
                    </span>
                  </span>
                  <span className="font-mono-tabular text-xs font-bold text-slate-300 shrink-0">
                    {m.score1}–{m.score2}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-3 bg-[#101720] border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-800">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300">
              Knockout Progress
            </h2>
            <span className="text-xs font-mono-tabular text-slate-500">{pct}%</span>
          </div>
          <div className="space-y-1.5">
            {ROUND_ORDER.map((rk) => {
              const rMatches = tournament.matches.filter((m) => m.round === rk);
              const doneCount = rMatches.filter((m) => m.status === 'completed').length;
              return (
                <div key={rk} className="flex items-center justify-between text-sm">
                  <span
                    className={
                      doneCount === rMatches.length
                        ? 'text-emerald-400 font-medium'
                        : 'text-slate-300'
                    }
                  >
                    {ROUND_LABELS[rk]}
                  </span>
                  <span className="font-mono-tabular text-xs font-semibold text-slate-400">
                    {doneCount}/{rMatches.length}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
