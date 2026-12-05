import React, { useEffect, useState } from 'react';
import { AlertCircle, AlertTriangle, X } from 'lucide-react';
import {
  formatScoringLabel,
  getRequiredWinningFrames,
  type Match,
  type TournamentState,
} from '../shared/tournament.ts';
import { updateMatchApi } from '../api/client.ts';

interface MatchEditModalProps {
  match: Match | null;
  tournament: TournamentState;
  onClose: () => void;
  onUpdated: (t: TournamentState) => void;
}

export function MatchEditModal({ match, tournament, onClose, onUpdated }: MatchEditModalProps) {
  const [score1, setScore1] = useState(0);
  const [score2, setScore2] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (match) {
      setScore1(match.score1);
      setScore2(match.score2);
      setError(null);
    }
  }, [match?.id, match?.score1, match?.score2]);

  if (!match) return null;

  const reqFrames = getRequiredWinningFrames(tournament.scoring);
  const bothPlayersReady = Boolean(match.player1 && match.player2);
  const isCompleted = match.status === 'completed';

  const submitAction = async (
    action: 'start' | 'score' | 'complete' | 'reopen',
    s1 = score1,
    s2 = score2,
    winnerSlot?: 1 | 2
  ) => {
    setBusy(true);
    setError(null);
    try {
      const res = await updateMatchApi(match.id, {
        action,
        score1: s1,
        score2: s2,
        winnerSlot,
      });
      onUpdated(res.tournament);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update match.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="match-modal-title"
    >
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="match-modal-title" className="text-base font-bold text-slate-900">
              Match #{match.matchNumber} · {match.roundLabel}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Table {match.table} · {formatScoringLabel(tournament.scoring)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {isCompleted && (
            <div className="flex items-start gap-3 p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Score Correction Mode</p>
                <p className="mt-0.5">
                  Changing the winner of a completed match removes the previous winner from later rounds and resets any dependent downstream match results while preserving unaffected matches.
                </p>
              </div>
            </div>
          )}

          {!bothPlayersReady ? (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-600">
              This match is waiting for upstream feeder matches to finish before scores can be recorded.
            </div>
          ) : tournament.scoring.mode === 'single_game' ? (
            <div className="space-y-3">
              {[
                { slot: 1 as const, name: match.player1!, current: match.winner === match.player1 },
                { slot: 2 as const, name: match.player2!, current: match.winner === match.player2 },
              ].map((p) => (
                <div
                  key={p.slot}
                  className="flex items-center justify-between gap-4 p-3.5 bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <div>
                    <p className="text-xs text-slate-500">
                      Player {p.slot} {p.current ? '· Current Winner' : ''}
                    </p>
                    <p className="text-sm font-semibold text-slate-900">{p.name}</p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      submitAction('complete', p.slot === 1 ? 1 : 0, p.slot === 2 ? 1 : 0, p.slot)
                    }
                    className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                  >
                    {isCompleted ? 'Set as Winner (1–0)' : 'Record Winner (1–0)'}
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {[
                { slot: 1 as const, name: match.player1!, score: score1, setScore: setScore1 },
                { slot: 2 as const, name: match.player2!, score: score2, setScore: setScore2 },
              ].map((p) => (
                <div
                  key={p.slot}
                  className="flex items-center justify-between gap-4 p-3.5 bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500">Player {p.slot}</p>
                    <p className="text-sm font-semibold text-slate-900 truncate">{p.name}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busy || p.score <= 0}
                      onClick={() => p.setScore(Math.max(0, p.score - 1))}
                      className="w-10 h-10 flex items-center justify-center text-base font-bold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                    >
                      −
                    </button>
                    <input
                      type="number"
                      min={0}
                      max={reqFrames}
                      value={p.score}
                      onChange={(e) =>
                        p.setScore(Math.max(0, Math.min(reqFrames, parseInt(e.target.value, 10) || 0)))
                      }
                      className="w-14 h-10 text-center text-base font-mono-tabular font-bold text-slate-900 bg-white border border-slate-300 rounded-lg"
                    />
                    <button
                      type="button"
                      disabled={busy || p.score >= reqFrames}
                      onClick={() => p.setScore(Math.min(reqFrames, p.score + 1))}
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
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-4 bg-slate-50 border-t border-slate-200">
          <div className="flex items-center gap-2">
            {bothPlayersReady && !isCompleted && match.status === 'pending' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => submitAction('start')}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                Put Live on Table {match.table}
              </button>
            )}
            {bothPlayersReady && isCompleted && (
              <button
                type="button"
                disabled={busy}
                onClick={() => submitAction('reopen')}
                className="px-3.5 py-2 text-xs font-semibold text-amber-800 bg-amber-100 rounded-lg hover:bg-amber-200 cursor-pointer"
              >
                Reopen Match
              </button>
            )}
            {bothPlayersReady && !isCompleted && tournament.scoring.mode !== 'single_game' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => submitAction('score')}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                Save Live Score
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Cancel
            </button>
            {bothPlayersReady && tournament.scoring.mode !== 'single_game' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => submitAction('complete')}
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
              >
                {isCompleted ? 'Save Corrected Result' : 'Complete Match'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
