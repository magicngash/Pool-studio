import React, { useRef, useState } from 'react';
import { Upload, Users, AlertCircle, ClipboardList } from 'lucide-react';
import {
  BEST_OF_OPTIONS,
  formatScoringLabel,
  validatePlayers,
  type ScoringConfig,
  type ScoringMode,
  type TournamentState,
} from '../shared/tournament.ts';
import { createTournamentApi, restoreTournamentApi } from '../api/client.ts';

interface SetupScreenProps {
  onCreated: (tournament: TournamentState) => void;
}

function createEmptyRoster(): string[] {
  return Array.from({ length: 32 }, () => '');
}

export function SetupScreen({ onCreated }: SetupScreenProps) {
  const [name, setName] = useState('Club 32-Player Pool Open');
  const [scoringMode, setScoringMode] = useState<ScoringMode>('race_to');
  const [raceTarget, setRaceTarget] = useState<number>(5);
  const [bestOfTarget, setBestOfTarget] = useState<number>(5);
  const [players, setPlayers] = useState<string[]>(createEmptyRoster);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const currentScoring: ScoringConfig =
    scoringMode === 'single_game'
      ? { mode: 'single_game', targetFrames: 1 }
      : scoringMode === 'best_of'
      ? { mode: 'best_of', targetFrames: bestOfTarget }
      : { mode: 'race_to', targetFrames: raceTarget };

  const filledCount = players.filter((p) => p.trim().length > 0).length;

  const handlePlayerChange = (index: number, value: string) => {
    setPlayers((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  };

  const handleFillTestPlayers = () => {
    setPlayers(
      Array.from({ length: 32 }, (_, idx) => `Player ${String(idx + 1).padStart(2, '0')}`)
    );
    setError(null);
  };

  const handleClearPlayers = () => {
    setPlayers(createEmptyRoster());
    setError(null);
  };

  const handleApplyBulk = () => {
    const lines = bulkText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    if (lines.length === 0) {
      setError('Paste at least one player name (one per line).');
      return;
    }
    const next = Array.from({ length: 32 }, (_, idx) => lines[idx] ?? '');
    setPlayers(next);
    setBulkOpen(false);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Enter a tournament name.');
      return;
    }

    const playerCheck = validatePlayers(players);
    if (!playerCheck.valid) {
      setError(playerCheck.error || 'Please enter 32 unique player names.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createTournamentApi({
        name: name.trim(),
        players: playerCheck.cleaned,
        scoring: currentScoring,
      });
      onCreated(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create tournament.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const restored = await restoreTournamentApi(parsed);
      onCreated(restored);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not restore backup JSON file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            New 32-Player Tournament Setup
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Configure the tournament title, match scoring format, and 32 player entries. Matches 1–8
            open on Table 1 and Matches 9–16 open on Table 2 with cross-table Round of 16 pairing.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <input
            ref={restoreInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleRestoreFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => restoreInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Restore Backup JSON
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-6 flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800"
        >
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Setup validation error</p>
            <p className="mt-0.5">{error}</p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-8">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-6 bg-white border border-slate-200 rounded-xl">
          <div className="lg:col-span-5 space-y-2">
            <label htmlFor="tournament-name" className="block text-sm font-semibold text-slate-900">
              Tournament Name
            </label>
            <input
              id="tournament-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Saturday 8-Ball Championship"
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
              required
            />
            <p className="text-xs text-slate-500">
              Displayed on the operator dashboard and the 60-inch Smart TV scoreboard.
            </p>
          </div>

          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <span className="text-sm font-semibold text-slate-900">Scoring Format</span>
              <span className="text-xs font-medium text-emerald-700">
                Active Rule: {formatScoringLabel(currentScoring)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setScoringMode('race_to')}
                className={`px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  scoringMode === 'race_to'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Race to Frames
              </button>
              <button
                type="button"
                onClick={() => setScoringMode('single_game')}
                className={`px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  scoringMode === 'single_game'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Single Game
              </button>
              <button
                type="button"
                onClick={() => setScoringMode('best_of')}
                className={`px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  scoringMode === 'best_of'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Best of 3 / 5 / 7 / 9
              </button>
            </div>

            {scoringMode === 'race_to' && (
              <div className="flex items-center gap-4 pt-1">
                <label htmlFor="race-target" className="text-sm text-slate-700">
                  Target winning frames:
                </label>
                <input
                  id="race-target"
                  type="number"
                  min={1}
                  max={25}
                  value={raceTarget}
                  onChange={(e) => setRaceTarget(Math.max(1, Math.min(25, Number(e.target.value) || 1)))}
                  className="w-24 px-3 py-2 text-sm font-mono-tabular text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
                <span className="text-xs text-slate-500">First player to reach {raceTarget} wins.</span>
              </div>
            )}

            {scoringMode === 'single_game' && (
              <p className="text-sm text-slate-600 pt-1">
                One rack per match. Operator selects the winning player (1–0).
              </p>
            )}

            {scoringMode === 'best_of' && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-sm text-slate-700 mr-2">Match length:</span>
                {BEST_OF_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setBestOfTarget(opt)}
                    className={`px-3.5 py-2 text-sm font-medium rounded-lg border transition-colors cursor-pointer ${
                      bestOfTarget === opt
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    Best of {opt}
                  </button>
                ))}
                <span className="text-xs text-slate-500 ml-2">
                  Requires {Math.ceil(bestOfTarget / 2)} frames to advance.
                </span>
              </div>
            )}
          </div>
        </section>

        <section className="p-6 bg-white border border-slate-200 rounded-xl space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                <Users className="w-5 h-5 text-slate-700" />
                32-Player Entry Sheet
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {filledCount} of 32 slots filled · Slots 1–16 start on Table 1 (Matches 1–8) · Slots 17–32 start on Table 2 (Matches 9–16)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setBulkOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap cursor-pointer"
              >
                <ClipboardList className="w-3.5 h-3.5" />
                {bulkOpen ? 'Hide Paste Box' : 'Paste 32 Names'}
              </button>
              <button
                type="button"
                onClick={handleFillTestPlayers}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap cursor-pointer"
              >
                Fill Test Players (01–32)
              </button>
              <button
                type="button"
                onClick={handleClearPlayers}
                className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 px-2.5 py-2 transition-colors whitespace-nowrap cursor-pointer"
              >
                Clear All
              </button>
            </div>
          </div>

          {bulkOpen && (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
              <label htmlFor="bulk-names" className="block text-xs font-semibold text-slate-700">
                Paste player names (one per line, up to 32 lines)
              </label>
              <textarea
                id="bulk-names"
                rows={6}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={'Alice Johnson\nBob Smith\nCharlie Brown\n...'}
                className="w-full p-3 text-sm font-mono-tabular bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setBulkOpen(false)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleApplyBulk}
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
                >
                  Apply to Roster
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div>
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
                <h3 className="text-sm font-semibold text-slate-900">
                  Table 1 Opening Bracket · Matches 1–8
                </h3>
                <span className="text-xs text-slate-500">Players 1–16</span>
              </div>
              <div className="space-y-3">
                {Array.from({ length: 8 }, (_, mIdx) => {
                  const slotA = mIdx * 2;
                  const slotB = slotA + 1;
                  return (
                    <div
                      key={`t1-${mIdx}`}
                      className="grid grid-cols-12 items-center gap-2 p-2.5 bg-slate-50/70 border border-slate-200 rounded-lg"
                    >
                      <span className="col-span-2 text-xs font-mono-tabular font-semibold text-slate-600">
                        M{mIdx + 1} · T1
                      </span>
                      <div className="col-span-5">
                        <input
                          type="text"
                          value={players[slotA]}
                          onChange={(e) => handlePlayerChange(slotA, e.target.value)}
                          placeholder={`Player ${slotA + 1}`}
                          aria-label={`Player ${slotA + 1}`}
                          className="w-full px-2.5 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>
                      <div className="col-span-5">
                        <input
                          type="text"
                          value={players[slotB]}
                          onChange={(e) => handlePlayerChange(slotB, e.target.value)}
                          placeholder={`Player ${slotB + 1}`}
                          aria-label={`Player ${slotB + 1}`}
                          className="w-full px-2.5 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
                <h3 className="text-sm font-semibold text-slate-900">
                  Table 2 Opening Bracket · Matches 9–16
                </h3>
                <span className="text-xs text-slate-500">Players 17–32</span>
              </div>
              <div className="space-y-3">
                {Array.from({ length: 8 }, (_, offset) => {
                  const mIdx = offset + 8;
                  const slotA = mIdx * 2;
                  const slotB = slotA + 1;
                  return (
                    <div
                      key={`t2-${mIdx}`}
                      className="grid grid-cols-12 items-center gap-2 p-2.5 bg-slate-50/70 border border-slate-200 rounded-lg"
                    >
                      <span className="col-span-2 text-xs font-mono-tabular font-semibold text-slate-600">
                        M{mIdx + 1} · T2
                      </span>
                      <div className="col-span-5">
                        <input
                          type="text"
                          value={players[slotA]}
                          onChange={(e) => handlePlayerChange(slotA, e.target.value)}
                          placeholder={`Player ${slotA + 1}`}
                          aria-label={`Player ${slotA + 1}`}
                          className="w-full px-2.5 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>
                      <div className="col-span-5">
                        <input
                          type="text"
                          value={players[slotB]}
                          onChange={(e) => handlePlayerChange(slotB, e.target.value)}
                          placeholder={`Player ${slotB + 1}`}
                          aria-label={`Player ${slotB + 1}`}
                          className="w-full px-2.5 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs text-slate-500">
              Generates 31 knockout matches (16 Opening, 8 Round of 16, 4 Quarter-finals, 2 Semi-finals, 1 Final) and auto-saves to disk.
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-3 text-sm font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {submitting ? 'Generating Bracket...' : 'Generate 32-Player Tournament'}
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}
