import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Play, RotateCcw } from 'lucide-react';
import {
  ROUND_ORDER,
  formatScoringLabel,
  getRequiredWinningFrames,
  getTableSpotlightMatch,
  type Match,
  type TournamentState,
} from '../shared/tournament.ts';
import { updateMatchApi } from '../api/client.ts';

interface TableControlCardProps {
  table: 1 | 2;
  tournament: TournamentState;
  onUpdated: (t: TournamentState) => void;
}

export function TableControlCard({ table, tournament, onUpdated }: TableControlCardProps) {
  const spotlightMatch = getTableSpotlightMatch(tournament, table);

  const selectableMatches = tournament.matches.filter(
    (m) => m.table === table && m.status !== 'completed' && m.player1 && m.player2
  );

  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(spotlightMatch?.id ?? null);
  const [score1, setScore1] = useState<number>(0);
  const [score2, setScore2] = useState<number>(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const activeMatch: Match | null =
    selectableMatches.find((m) => m.id === selectedMatchId) ?? spotlightMatch ?? null;

  useEffect(() => {
    if (spotlightMatch && (!selectedMatchId || !selectableMatches.some((m) => m.id === selectedMatchId))) {
      setSelectedMatchId(spotlightMatch.id);
    } else if (!spotlightMatch) {
      setSelectedMatchId(null);
    }
  }, [spotlightMatch?.id, tournament.updatedAt]);

  useEffect(() => {
    if (activeMatch) {
      setScore1(activeMatch.score1);
      setScore2(activeMatch.score2);
    } else {
      setScore1(0);
      setScore2(0);
    }
    setError(null);
  }, [activeMatch?.id, activeMatch?.score1, activeMatch?.score2]);

  const reqFrames = getRequiredWinningFrames(tournament.scoring);

  const handleAction = async (
    action: 'start' | 'score' | 'complete',
    s1 = score1,
    s2 = score2,
    winnerSlot?: 1 | 2
  ) => {
    if (!activeMatch) return;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await updateMatchApi(activeMatch.id, {
        action,
        score1: s1,
        score2: s2,
        winnerSlot,
      });
      onUpdated(res.tournament);
      if (action === 'start') {
        setFeedback(`Match ${activeMatch.matchNumber} is now live on Table ${table}.`);
      } else if (action === 'score') {
        setFeedback(`Live score saved (${s1}–${s2}).`);
      } else {
        setFeedback(`Match ${activeMatch.matchNumber} completed.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update match.');
    } finally {
      setBusy(false);
    }
  };

  const adjustScore = async (slot: 1 | 2, delta: number) => {
    const next1 = slot === 1 ? Math.max(0, Math.min(reqFrames, score1 + delta)) : score1;
    const next2 = slot === 2 ? Math.max(0, Math.min(reqFrames, score2 + delta)) : score2;
    setScore1(next1);
    setScore2(next2);
    setError(null);
  };

  const pendingOnTable = tournament.matches.filter(
    (m) => m.table === table && m.status === 'pending' && (!m.player1 || !m.player2)
  ).length;

  const completedOnTable = tournament.matches.filter(
    (m) => m.table === table && m.status === 'completed'
  ).length;

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Table {table} Control</h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {completedOnTable} completed · {selectableMatches.length} ready · {pendingOnTable} awaiting players
            </p>
          </div>

          {selectableMatches.length > 1 && (
            <select
              aria-label={`Select Table ${table} match`}
              value={activeMatch?.id ?? ''}
              onChange={(e) => setSelectedMatchId(e.target.value)}
              className="px-3 py-2 text-xs font-medium text-slate-800 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              {ROUND_ORDER.map((rk) =>
                selectableMatches
                  .filter((m) => m.round === rk)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      M{m.matchNumber} ({m.roundLabel}): {m.player1} vs {m.player2}
                      {m.status === 'in_progress' ? ' [LIVE]' : ''}
                    </option>
                  ))
              )}
            </select>
          )}
        </div>

        {!activeMatch ? (
          <div className="py-10 text-center space-y-2">
            <p className="text-sm font-medium text-slate-700">
              No ready match currently waiting on Table {table}.
            </p>
            <p className="text-xs text-slate-500">
              {tournament.champion
                ? `Tournament complete. Champion: ${tournament.champion}.`
                : 'Complete feeder matches to unlock the next round on this table.'}
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-slate-600 font-medium">
                <span className="font-mono-tabular font-semibold text-slate-900">
                  Match #{activeMatch.matchNumber}
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeMatch.roundLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{formatScoringLabel(tournament.scoring)}</span>
              </div>
              <span
                className={`font-semibold ${
                  activeMatch.status === 'in_progress' ? 'text-emerald-700' : 'text-slate-600'
                }`}
              >
                {activeMatch.status === 'in_progress' ? 'Live on Table' : 'Ready to Start'}
              </span>
            </div>

            {tournament.scoring.mode === 'single_game' ? (
              <div className="space-y-3">
                {[
                  { slot: 1 as const, name: activeMatch.player1!, score: score1 },
                  { slot: 2 as const, name: activeMatch.player2!, score: score2 },
                ].map((p) => (
                  <div
                    key={p.slot}
                    className="flex items-center justify-between gap-4 p-4 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500">Player {p.slot}</p>
                      <p className="text-base font-semibold text-slate-900 truncate">{p.name}</p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleAction('complete', p.slot === 1 ? 1 : 0, p.slot === 2 ? 1 : 0, p.slot)}
                      className="px-4 py-2.5 text-sm font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Record Winner (1–0)
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                {[
                  { slot: 1 as const, name: activeMatch.player1!, score: score1, setScore: setScore1 },
                  { slot: 2 as const, name: activeMatch.player2!, score: score2, setScore: setScore2 },
                ].map((p) => (
                  <div
                    key={p.slot}
                    className="flex items-center justify-between gap-4 p-3.5 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-slate-500">Player {p.slot}</p>
                      <p className="text-base font-semibold text-slate-900 truncate">{p.name}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busy || p.score <= 0}
                        onClick={() => adjustScore(p.slot, -1)}
                        aria-label={`Decrease score for ${p.name}`}
                        className="w-10 h-10 flex items-center justify-center text-base font-bold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                      >
                        −
                      </button>
                      <input
                        type="number"
                        min={0}
                        max={reqFrames}
                        value={p.score}
                        aria-label={`Score for ${p.name}`}
                        onChange={(e) => {
                          const val = Math.max(0, Math.min(reqFrames, parseInt(e.target.value, 10) || 0));
                          p.setScore(val);
                          setError(null);
                        }}
                        className="w-14 h-10 text-center text-lg font-mono-tabular font-bold text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                      <button
                        type="button"
                        disabled={busy || p.score >= reqFrames}
                        onClick={() => adjustScore(p.slot, 1)}
                        aria-label={`Increase score for ${p.name}`}
                        className="w-10 h-10 flex items-center justify-center text-base font-bold text-slate-900 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {feedback && !error && (
              <div className="flex items-center gap-2 text-xs text-emerald-700 font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{feedback}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-2">
                {activeMatch.status === 'pending' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleAction('start')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200 disabled:opacity-50 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Put Live on TV
                  </button>
                )}
                {tournament.scoring.mode !== 'single_game' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleAction('score')}
                    className="px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                  >
                    Update Live Score
                  </button>
                )}
                {(score1 !== activeMatch.score1 || score2 !== activeMatch.score2) && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setScore1(activeMatch.score1);
                      setScore2(activeMatch.score2);
                      setError(null);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Revert
                  </button>
                )}
              </div>

              {tournament.scoring.mode !== 'single_game' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleAction('complete')}
                  className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  Complete & Advance Winner
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
