import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import {
  ROUND_LABELS,
  ROUND_ORDER,
  type Match,
  type RoundKey,
  type TournamentState,
} from '../shared/tournament.ts';

interface MatchListAndHistoryProps {
  tournament: TournamentState;
  onSelectMatch: (match: Match) => void;
}

export function MatchListAndHistory({ tournament, onSelectMatch }: MatchListAndHistoryProps) {
  const [roundFilter, setRoundFilter] = useState<'all' | RoundKey>('all');
  const [tableFilter, setTableFilter] = useState<'all' | 1 | 2>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'ready' | 'in_progress' | 'completed'>('all');
  const [query, setQuery] = useState('');

  const filteredMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tournament.matches.filter((m) => {
      if (roundFilter !== 'all' && m.round !== roundFilter) return false;
      if (tableFilter !== 'all' && m.table !== tableFilter) return false;
      if (statusFilter === 'ready') {
        if (!(m.status === 'pending' && m.player1 && m.player2)) return false;
      } else if (statusFilter !== 'all' && m.status !== statusFilter) {
        return false;
      }
      if (q) {
        const p1 = (m.player1 ?? '').toLowerCase();
        const p2 = (m.player2 ?? '').toLowerCase();
        const mNum = `m${m.matchNumber}`;
        if (!p1.includes(q) && !p2.includes(q) && !mNum.includes(q)) return false;
      }
      return true;
    });
  }, [tournament.matches, roundFilter, tableFilter, statusFilter, query]);

  const completedMatches = useMemo(
    () =>
      tournament.matches
        .filter((m) => m.status === 'completed')
        .sort((a, b) => {
          if (a.completedAt && b.completedAt) {
            return b.completedAt.localeCompare(a.completedAt);
          }
          return b.matchNumber - a.matchNumber;
        }),
    [tournament.matches]
  );

  return (
    <div className="space-y-8">
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">All Tournament Matches (31)</h2>
            <p className="text-xs text-slate-500">
              Filter by round, table, status, or player name to inspect or edit any match.
            </p>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search player or M#..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setRoundFilter('all')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                roundFilter === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              All Rounds
            </button>
            {ROUND_ORDER.map((rk) => (
              <button
                key={rk}
                type="button"
                onClick={() => setRoundFilter(rk)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                  roundFilter === rk ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                {ROUND_LABELS[rk]}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['all', 1, 2] as const).map((t) => (
              <button
                key={String(t)}
                type="button"
                onClick={() => setTableFilter(t)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                  tableFilter === t ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                {t === 'all' ? 'All Tables' : `Table ${t}`}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { key: 'all', label: 'All Status' },
                { key: 'ready', label: 'Ready' },
                { key: 'in_progress', label: 'Live' },
                { key: 'completed', label: 'Completed' },
              ] as const
            ).map((st) => (
              <button
                key={st.key}
                type="button"
                onClick={() => setStatusFilter(st.key)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                  statusFilter === st.key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                <th className="py-2.5 pr-4">Match</th>
                <th className="py-2.5 pr-4">Round</th>
                <th className="py-2.5 pr-4">Table</th>
                <th className="py-2.5 pr-4">Player 1</th>
                <th className="py-2.5 pr-4 text-center">Score</th>
                <th className="py-2.5 pr-4">Player 2</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredMatches.map((m) => {
                const p1Src = m.sourceMatch1Id
                  ? tournament.matches.find((s) => s.id === m.sourceMatch1Id)?.matchNumber
                  : null;
                const p2Src = m.sourceMatch2Id
                  ? tournament.matches.find((s) => s.id === m.sourceMatch2Id)?.matchNumber
                  : null;
                const ready = Boolean(m.player1 && m.player2);

                return (
                  <tr key={m.id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 pr-4 font-mono-tabular font-semibold text-slate-900">
                      M{m.matchNumber}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-600 whitespace-nowrap">{m.roundLabel}</td>
                    <td className="py-2.5 pr-4 font-mono-tabular text-slate-700 whitespace-nowrap">
                      Table {m.table}
                    </td>
                    <td
                      className={`py-2.5 pr-4 ${
                        m.winner && m.winner === m.player1
                          ? 'font-bold text-slate-900'
                          : m.player1
                          ? 'text-slate-800'
                          : 'text-slate-400'
                      }`}
                    >
                      {m.player1 ?? (p1Src ? `Winner M${p1Src}` : 'TBD')}
                    </td>
                    <td className="py-2.5 pr-4 text-center font-mono-tabular font-semibold text-slate-900 whitespace-nowrap">
                      {ready ? `${m.score1} – ${m.score2}` : '–'}
                    </td>
                    <td
                      className={`py-2.5 pr-4 ${
                        m.winner && m.winner === m.player2
                          ? 'font-bold text-slate-900'
                          : m.player2
                          ? 'text-slate-800'
                          : 'text-slate-400'
                      }`}
                    >
                      {m.player2 ?? (p2Src ? `Winner M${p2Src}` : 'TBD')}
                    </td>
                    <td className="py-2.5 pr-4 text-xs font-semibold whitespace-nowrap">
                      {m.status === 'in_progress' ? (
                        <span className="text-emerald-700">Live</span>
                      ) : m.status === 'completed' ? (
                        <span className="text-slate-700">Completed · {m.winner}</span>
                      ) : ready ? (
                        <span className="text-slate-600">Ready</span>
                      ) : (
                        <span className="text-slate-400">Awaiting Feeder</span>
                      )}
                    </td>
                    <td className="py-2.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={!ready}
                        onClick={() => onSelectMatch(m)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                      >
                        {m.status === 'completed' ? 'Correct' : 'Score'}
                      </button>
                    </td>
                  </tr>
                );
              })}
              {filteredMatches.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-sm text-slate-500">
                    No matches match the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">Completed Match History</h2>
          <span className="text-xs font-mono-tabular text-slate-500">
            {completedMatches.length} of {tournament.matches.length} completed
          </span>
        </div>

        {completedMatches.length === 0 ? (
          <p className="text-sm text-slate-500 py-4">
            No matches completed yet. Completed results will appear here in reverse chronological order.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {completedMatches.map((m) => (
              <div
                key={`hist-${m.id}`}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-tabular font-semibold text-slate-900">M{m.matchNumber}</span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-600">{m.roundLabel}</span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-600">Table {m.table}</span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-900 font-medium">
                    {m.player1}{' '}
                    <span className="font-mono-tabular font-bold px-1">
                      {m.score1}–{m.score2}
                    </span>{' '}
                    {m.player2}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs font-semibold text-emerald-700">Winner: {m.winner}</span>
                  <button
                    type="button"
                    onClick={() => onSelectMatch(m)}
                    className="px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                  >
                    Correct Result
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
