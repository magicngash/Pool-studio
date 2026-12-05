import React from 'react';
import { Trophy } from 'lucide-react';
import {
  ROUND_LABELS,
  ROUND_ORDER,
  type Match,
  type TournamentState,
} from '../shared/tournament.ts';

interface BracketViewProps {
  tournament: TournamentState;
  onSelectMatch: (match: Match) => void;
}

export function BracketView({ tournament, onSelectMatch }: BracketViewProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Full 32-Player Knockout Bracket</h2>
          <p className="text-xs text-slate-500">
            Cross-table Round of 16 pairing: Opening Match 1 vs 9, 2 vs 10, 3 vs 11, 4 vs 12, 5 vs 13, 6 vs 14, 7 vs 15, 8 vs 16. Click any match to score or correct.
          </p>
        </div>
        {tournament.champion && (
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-amber-50 border border-amber-300 rounded-lg text-sm font-semibold text-amber-900 shrink-0">
            <Trophy className="w-4 h-4 text-amber-600" />
            Champion: {tournament.champion}
          </div>
        )}
      </div>

      <div className="overflow-x-auto pb-4">
        <div className="min-w-[1220px] grid grid-cols-5 gap-4 items-start">
          {ROUND_ORDER.map((roundKey) => {
            const roundMatches = tournament.matches
              .filter((m) => m.round === roundKey)
              .sort((a, b) => a.roundMatchIndex - b.roundMatchIndex);

            return (
              <div key={roundKey} className="space-y-3">
                <div className="pb-2 border-b border-slate-200 flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    {ROUND_LABELS[roundKey]}
                  </h3>
                  <span className="text-xs font-mono-tabular text-slate-500">
                    {roundMatches.filter((m) => m.status === 'completed').length}/{roundMatches.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {roundMatches.map((m) => {
                    const isLive = m.status === 'in_progress';
                    const isDone = m.status === 'completed';
                    const p1Source = m.sourceMatch1Id
                      ? tournament.matches.find((src) => src.id === m.sourceMatch1Id)?.matchNumber
                      : null;
                    const p2Source = m.sourceMatch2Id
                      ? tournament.matches.find((src) => src.id === m.sourceMatch2Id)?.matchNumber
                      : null;

                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onSelectMatch(m)}
                        className={`w-full text-left bg-white border rounded-lg p-3 transition-colors cursor-pointer ${
                          isLive
                            ? 'border-emerald-600 ring-1 ring-emerald-600'
                            : isDone
                            ? 'border-slate-300 hover:border-slate-400'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px] text-slate-500 pb-1.5 mb-1.5 border-b border-slate-100">
                          <span className="font-mono-tabular font-semibold text-slate-700">
                            M{m.matchNumber} · Table {m.table}
                          </span>
                          <span
                            className={`font-semibold ${
                              isLive
                                ? 'text-emerald-700'
                                : isDone
                                ? 'text-slate-700'
                                : 'text-slate-400'
                            }`}
                          >
                            {isLive ? 'Live' : isDone ? 'Final' : 'Pending'}
                          </span>
                        </div>

                        <div className="space-y-1">
                          <div
                            className={`flex items-center justify-between gap-2 text-xs py-0.5 ${
                              isDone && m.winner === m.player1
                                ? 'font-bold text-slate-900'
                                : m.player1
                                ? 'text-slate-700'
                                : 'text-slate-400'
                            }`}
                          >
                            <span className="truncate">
                              {m.player1 ?? (p1Source ? `Winner M${p1Source}` : 'TBD')}
                            </span>
                            <span className="font-mono-tabular font-semibold shrink-0">
                              {m.player1 && m.player2 ? m.score1 : '–'}
                            </span>
                          </div>

                          <div
                            className={`flex items-center justify-between gap-2 text-xs py-0.5 ${
                              isDone && m.winner === m.player2
                                ? 'font-bold text-slate-900'
                                : m.player2
                                ? 'text-slate-700'
                                : 'text-slate-400'
                            }`}
                          >
                            <span className="truncate">
                              {m.player2 ?? (p2Source ? `Winner M${p2Source}` : 'TBD')}
                            </span>
                            <span className="font-mono-tabular font-semibold shrink-0">
                              {m.player1 && m.player2 ? m.score2 : '–'}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
