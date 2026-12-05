export type ScoringMode = 'race_to' | 'single_game' | 'best_of';

export interface ScoringConfig {
  mode: ScoringMode;
  targetFrames: number;
}

export type RoundKey =
  | 'opening'
  | 'round_of_16'
  | 'quarter_finals'
  | 'semi_finals'
  | 'final';

export type MatchStatus = 'pending' | 'in_progress' | 'completed';

export interface Match {
  id: string;
  matchNumber: number;
  round: RoundKey;
  roundLabel: string;
  roundMatchIndex: number;
  table: 1 | 2;
  player1: string | null;
  player2: string | null;
  score1: number;
  score2: number;
  status: MatchStatus;
  winner: string | null;
  nextMatchId: string | null;
  nextSlot: 'player1' | 'player2' | null;
  sourceMatch1Id: string | null;
  sourceMatch2Id: string | null;
  completedAt: string | null;
}

export interface TournamentState {
  version: number;
  id: string;
  name: string;
  players: string[];
  scoring: ScoringConfig;
  matches: Match[];
  champion: string | null;
  createdAt: string;
  updatedAt: string;
}

export const ROUND_ORDER: RoundKey[] = [
  'opening',
  'round_of_16',
  'quarter_finals',
  'semi_finals',
  'final',
];

export const ROUND_LABELS: Record<RoundKey, string> = {
  opening: 'Opening Round',
  round_of_16: 'Round of 16',
  quarter_finals: 'Quarter-finals',
  semi_finals: 'Semi-finals',
  final: 'Final',
};

export const BEST_OF_OPTIONS = [3, 5, 7, 9] as const;

export function validateScoringConfig(scoring: ScoringConfig): string | null {
  if (!scoring || !['race_to', 'single_game', 'best_of'].includes(scoring.mode)) {
    return 'Invalid scoring mode. Choose Race to, Single game, or Best of.';
  }
  if (scoring.mode === 'single_game') {
    return null;
  }
  if (scoring.mode === 'race_to') {
    if (!Number.isInteger(scoring.targetFrames) || scoring.targetFrames < 1 || scoring.targetFrames > 25) {
      return 'Race-to target frames must be a whole number between 1 and 25.';
    }
    return null;
  }
  if (scoring.mode === 'best_of') {
    if (![3, 5, 7, 9].includes(scoring.targetFrames)) {
      return 'Best-of mode supports 3, 5, 7, or 9 frames.';
    }
    return null;
  }
  return 'Invalid scoring configuration.';
}

export function normalizeScoringConfig(scoring: ScoringConfig): ScoringConfig {
  if (scoring.mode === 'single_game') {
    return { mode: 'single_game', targetFrames: 1 };
  }
  if (scoring.mode === 'best_of') {
    const valid = [3, 5, 7, 9].includes(scoring.targetFrames) ? scoring.targetFrames : 5;
    return { mode: 'best_of', targetFrames: valid };
  }
  const target = Number.isInteger(scoring.targetFrames)
    ? Math.max(1, Math.min(25, scoring.targetFrames))
    : 5;
  return { mode: 'race_to', targetFrames: target };
}

export function getRequiredWinningFrames(scoring: ScoringConfig): number {
  if (scoring.mode === 'single_game') return 1;
  if (scoring.mode === 'best_of') return Math.ceil(scoring.targetFrames / 2);
  return scoring.targetFrames;
}

export function getMaxFramesPerMatch(scoring: ScoringConfig): number {
  if (scoring.mode === 'single_game') return 1;
  if (scoring.mode === 'best_of') return scoring.targetFrames;
  return scoring.targetFrames * 2 - 1;
}

export function formatScoringLabel(scoring: ScoringConfig): string {
  if (scoring.mode === 'single_game') return 'Single Game';
  if (scoring.mode === 'best_of') {
    const req = getRequiredWinningFrames(scoring);
    return `Best of ${scoring.targetFrames} (First to ${req})`;
  }
  return `Race to ${scoring.targetFrames}`;
}

export function validatePlayers(players: string[]): { valid: boolean; cleaned: string[]; error?: string } {
  if (!Array.isArray(players) || players.length !== 32) {
    return { valid: false, cleaned: [], error: 'Exactly 32 players are required.' };
  }
  const cleaned = players.map((p) => (typeof p === 'string' ? p.trim() : ''));
  const emptyIndices = cleaned
    .map((name, idx) => (name.length === 0 ? idx + 1 : -1))
    .filter((idx) => idx !== -1);

  if (emptyIndices.length > 0) {
    return {
      valid: false,
      cleaned,
      error: `Missing player name for slot(s): ${emptyIndices.slice(0, 6).join(', ')}${emptyIndices.length > 6 ? '...' : ''}.`,
    };
  }

  const seen = new Map<string, number>();
  for (let i = 0; i < cleaned.length; i++) {
    const key = cleaned[i].toLowerCase();
    if (seen.has(key)) {
      return {
        valid: false,
        cleaned,
        error: `Duplicate player name "${cleaned[i]}" in slots ${seen.get(key)! + 1} and ${i + 1}. Player names must be unique.`,
      };
    }
    seen.set(key, i);
  }

  return { valid: true, cleaned };
}

export function createTournament(
  name: string,
  players: string[],
  scoring: ScoringConfig
): TournamentState {
  const cleanName = name.trim();
  if (!cleanName) {
    throw new Error('Tournament name is required.');
  }

  const scoringError = validateScoringConfig(scoring);
  if (scoringError) {
    throw new Error(scoringError);
  }
  const normalizedScoring = normalizeScoringConfig(scoring);

  const playerValidation = validatePlayers(players);
  if (!playerValidation.valid) {
    throw new Error(playerValidation.error || 'Invalid player list.');
  }
  const cleanPlayers = playerValidation.cleaned;

  const matches: Match[] = [];
  let matchNumber = 1;

  // 1. Opening Round (16 matches)
  // Matches 1-8 on Table 1 -> feed player1 slot of R2-M1..R2-M8
  // Matches 9-16 on Table 2 -> feed player2 slot of R2-M1..R2-M8
  for (let i = 1; i <= 16; i++) {
    const table: 1 | 2 = i <= 8 ? 1 : 2;
    const r16Index = i <= 8 ? i : i - 8;
    const nextSlot: 'player1' | 'player2' = i <= 8 ? 'player1' : 'player2';
    const p1 = cleanPlayers[(i - 1) * 2];
    const p2 = cleanPlayers[(i - 1) * 2 + 1];

    matches.push({
      id: `R1-M${i}`,
      matchNumber: matchNumber++,
      round: 'opening',
      roundLabel: ROUND_LABELS.opening,
      roundMatchIndex: i,
      table,
      player1: p1,
      player2: p2,
      score1: 0,
      score2: 0,
      status: 'pending',
      winner: null,
      nextMatchId: `R2-M${r16Index}`,
      nextSlot,
      sourceMatch1Id: null,
      sourceMatch2Id: null,
      completedAt: null,
    });
  }

  // 2. Round of 16 (8 matches)
  // R2-M1..M4 on Table 1, R2-M5..M8 on Table 2
  // Cross-table feeders: R2-M(k) gets winner of R1-M(k) vs R1-M(k+8)
  for (let i = 1; i <= 8; i++) {
    const table: 1 | 2 = i <= 4 ? 1 : 2;
    const qfIndex = Math.ceil(i / 2);
    const nextSlot: 'player1' | 'player2' = i % 2 === 1 ? 'player1' : 'player2';

    matches.push({
      id: `R2-M${i}`,
      matchNumber: matchNumber++,
      round: 'round_of_16',
      roundLabel: ROUND_LABELS.round_of_16,
      roundMatchIndex: i,
      table,
      player1: null,
      player2: null,
      score1: 0,
      score2: 0,
      status: 'pending',
      winner: null,
      nextMatchId: `R3-M${qfIndex}`,
      nextSlot,
      sourceMatch1Id: `R1-M${i}`,
      sourceMatch2Id: `R1-M${i + 8}`,
      completedAt: null,
    });
  }

  // 3. Quarter-finals (4 matches)
  // R3-M1..M2 on Table 1, R3-M3..M4 on Table 2
  for (let i = 1; i <= 4; i++) {
    const table: 1 | 2 = i <= 2 ? 1 : 2;
    const sfIndex = Math.ceil(i / 2);
    const nextSlot: 'player1' | 'player2' = i % 2 === 1 ? 'player1' : 'player2';

    matches.push({
      id: `R3-M${i}`,
      matchNumber: matchNumber++,
      round: 'quarter_finals',
      roundLabel: ROUND_LABELS.quarter_finals,
      roundMatchIndex: i,
      table,
      player1: null,
      player2: null,
      score1: 0,
      score2: 0,
      status: 'pending',
      winner: null,
      nextMatchId: `R4-M${sfIndex}`,
      nextSlot,
      sourceMatch1Id: `R2-M${(i - 1) * 2 + 1}`,
      sourceMatch2Id: `R2-M${(i - 1) * 2 + 2}`,
      completedAt: null,
    });
  }

  // 4. Semi-finals (2 matches)
  // R4-M1 on Table 1, R4-M2 on Table 2
  for (let i = 1; i <= 2; i++) {
    const table: 1 | 2 = i === 1 ? 1 : 2;
    const nextSlot: 'player1' | 'player2' = i === 1 ? 'player1' : 'player2';

    matches.push({
      id: `R4-M${i}`,
      matchNumber: matchNumber++,
      round: 'semi_finals',
      roundLabel: ROUND_LABELS.semi_finals,
      roundMatchIndex: i,
      table,
      player1: null,
      player2: null,
      score1: 0,
      score2: 0,
      status: 'pending',
      winner: null,
      nextMatchId: 'R5-M1',
      nextSlot,
      sourceMatch1Id: `R3-M${(i - 1) * 2 + 1}`,
      sourceMatch2Id: `R3-M${(i - 1) * 2 + 2}`,
      completedAt: null,
    });
  }

  // 5. Final (1 match) - Table 1
  matches.push({
    id: 'R5-M1',
    matchNumber: matchNumber++,
    round: 'final',
    roundLabel: ROUND_LABELS.final,
    roundMatchIndex: 1,
    table: 1,
    player1: null,
    player2: null,
    score1: 0,
    score2: 0,
    status: 'pending',
    winner: null,
    nextMatchId: null,
    nextSlot: null,
    sourceMatch1Id: 'R4-M1',
    sourceMatch2Id: 'R4-M2',
    completedAt: null,
  });

  const now = new Date().toISOString();
  return {
    version: 1,
    id: `cm-${Date.now()}`,
    name: cleanName,
    players: cleanPlayers,
    scoring: normalizedScoring,
    matches,
    champion: null,
    createdAt: now,
    updatedAt: now,
  };
}

export function validateMatchScores(
  scoring: ScoringConfig,
  score1: number,
  score2: number,
  finalize: boolean
): { valid: boolean; winnerSlot: 1 | 2 | null; error?: string } {
  if (!Number.isInteger(score1) || !Number.isInteger(score2) || score1 < 0 || score2 < 0) {
    return { valid: false, winnerSlot: null, error: 'Scores must be non-negative whole numbers.' };
  }

  const req = getRequiredWinningFrames(scoring);

  if (score1 > req || score2 > req) {
    return {
      valid: false,
      winnerSlot: null,
      error: `Score cannot exceed ${req} frames for ${formatScoringLabel(scoring)}.`,
    };
  }

  if (score1 === req && score2 === req) {
    return {
      valid: false,
      winnerSlot: null,
      error: 'Both players cannot reach the winning frame count. Tied scores are invalid.',
    };
  }

  if (!finalize) {
    return { valid: true, winnerSlot: null };
  }

  if (score1 === score2) {
    return {
      valid: false,
      winnerSlot: null,
      error: 'Match cannot finish in a tie. A valid winner is required.',
    };
  }

  if (scoring.mode === 'single_game') {
    if ((score1 === 1 && score2 === 0) || (score2 === 1 && score1 === 0)) {
      return { valid: true, winnerSlot: score1 === 1 ? 1 : 2 };
    }
    return {
      valid: false,
      winnerSlot: null,
      error: 'Single game match must finish 1-0 or 0-1.',
    };
  }

  if (scoring.mode === 'race_to') {
    if (score1 === req && score2 < req) {
      return { valid: true, winnerSlot: 1 };
    }
    if (score2 === req && score1 < req) {
      return { valid: true, winnerSlot: 2 };
    }
    return {
      valid: false,
      winnerSlot: null,
      error: `One player must reach exactly ${req} frames to win (Race to ${req}).`,
    };
  }

  // best_of
  if (score1 === req && score2 < req && score1 + score2 <= scoring.targetFrames) {
    return { valid: true, winnerSlot: 1 };
  }
  if (score2 === req && score1 < req && score1 + score2 <= scoring.targetFrames) {
    return { valid: true, winnerSlot: 2 };
  }
  return {
    valid: false,
    winnerSlot: null,
    error: `First player to ${req} frames wins (Best of ${scoring.targetFrames}).`,
  };
}

function cloneState(state: TournamentState): TournamentState {
  return {
    ...state,
    players: [...state.players],
    scoring: { ...state.scoring },
    matches: state.matches.map((m) => ({ ...m })),
  };
}

function resetDownstreamFrom(matchMap: Map<string, Match>, sourceMatch: Match): void {
  if (!sourceMatch.nextMatchId || !sourceMatch.nextSlot) return;
  const nextMatch = matchMap.get(sourceMatch.nextMatchId);
  if (!nextMatch) return;

  const expectedPlayer = sourceMatch.status === 'completed' ? sourceMatch.winner : null;
  const currentSlotValue = nextMatch[sourceMatch.nextSlot];
  const slotChanged = currentSlotValue !== expectedPlayer;

  nextMatch[sourceMatch.nextSlot] = expectedPlayer;

  if (
    slotChanged ||
    expectedPlayer === null
  ) {
    const hadProgress =
      nextMatch.score1 !== 0 ||
      nextMatch.score2 !== 0 ||
      nextMatch.status !== 'pending' ||
      nextMatch.winner !== null;

    if (hadProgress || slotChanged) {
      nextMatch.score1 = 0;
      nextMatch.score2 = 0;
      nextMatch.status = 'pending';
      nextMatch.winner = null;
      nextMatch.completedAt = null;
      resetDownstreamFrom(matchMap, nextMatch);
    }
  }
}

export function reconcileBracket(state: TournamentState): TournamentState {
  const next = cloneState(state);
  const matchMap = new Map<string, Match>(next.matches.map((m) => [m.id, m]));

  for (const roundKey of ROUND_ORDER) {
    const roundMatches = next.matches
      .filter((m) => m.round === roundKey)
      .sort((a, b) => a.roundMatchIndex - b.roundMatchIndex);

    for (const match of roundMatches) {
      if (match.sourceMatch1Id) {
        const s1 = matchMap.get(match.sourceMatch1Id);
        const expected1 = s1 && s1.status === 'completed' ? s1.winner : null;
        if (match.player1 !== expected1) {
          match.player1 = expected1;
          match.score1 = 0;
          match.score2 = 0;
          match.status = 'pending';
          match.winner = null;
          match.completedAt = null;
        }
      }
      if (match.sourceMatch2Id) {
        const s2 = matchMap.get(match.sourceMatch2Id);
        const expected2 = s2 && s2.status === 'completed' ? s2.winner : null;
        if (match.player2 !== expected2) {
          match.player2 = expected2;
          match.score1 = 0;
          match.score2 = 0;
          match.status = 'pending';
          match.winner = null;
          match.completedAt = null;
        }
      }

      if (!match.player1 || !match.player2) {
        match.score1 = 0;
        match.score2 = 0;
        match.status = 'pending';
        match.winner = null;
        match.completedAt = null;
      } else if (match.status === 'completed') {
        const check = validateMatchScores(next.scoring, match.score1, match.score2, true);
        if (!check.valid || !check.winnerSlot) {
          match.score1 = 0;
          match.score2 = 0;
          match.status = 'pending';
          match.winner = null;
          match.completedAt = null;
        } else {
          match.winner = check.winnerSlot === 1 ? match.player1 : match.player2;
        }
      } else {
        match.winner = null;
        match.completedAt = null;
      }
    }
  }

  const finalMatch = matchMap.get('R5-M1');
  next.champion =
    finalMatch && finalMatch.status === 'completed' ? finalMatch.winner : null;

  return next;
}

export interface MatchUpdateInput {
  matchId: string;
  action: 'start' | 'score' | 'complete' | 'reopen';
  score1?: number;
  score2?: number;
  winnerSlot?: 1 | 2;
}

export function applyMatchUpdate(
  state: TournamentState,
  input: MatchUpdateInput
): TournamentState {
  const next = cloneState(state);
  const matchMap = new Map<string, Match>(next.matches.map((m) => [m.id, m]));
  const match = matchMap.get(input.matchId);

  if (!match) {
    throw new Error(`Match "${input.matchId}" not found.`);
  }

  if (!match.player1 || !match.player2) {
    throw new Error(
      `Match ${match.matchNumber} (${match.roundLabel}) cannot be updated until both players are determined.`
    );
  }

  if (input.action === 'start') {
    if (match.status === 'completed') {
      throw new Error(
        `Match ${match.matchNumber} is already completed. Use score correction or reopen it first.`
      );
    }
    // Demote any other currently in-progress match on the same table back to pending (preserving its partial score)
    for (const m of next.matches) {
      if (m.id !== match.id && m.table === match.table && m.status === 'in_progress') {
        m.status = 'pending';
      }
    }
    match.status = 'in_progress';
    next.updatedAt = new Date().toISOString();
    return reconcileBracket(next);
  }

  if (input.action === 'reopen') {
    const wasCompleted = match.status === 'completed';
    // Demote any other currently in-progress match on the same table
    for (const m of next.matches) {
      if (m.id !== match.id && m.table === match.table && m.status === 'in_progress') {
        m.status = 'pending';
      }
    }
    match.status = 'in_progress';
    match.winner = null;
    match.completedAt = null;
    if (wasCompleted) {
      resetDownstreamFrom(matchMap, match);
    }
    next.updatedAt = new Date().toISOString();
    return reconcileBracket(next);
  }

  let s1 = input.score1 ?? match.score1;
  let s2 = input.score2 ?? match.score2;

  if (
    input.action === 'complete' &&
    next.scoring.mode === 'single_game' &&
    input.winnerSlot &&
    input.score1 === undefined &&
    input.score2 === undefined
  ) {
    s1 = input.winnerSlot === 1 ? 1 : 0;
    s2 = input.winnerSlot === 2 ? 1 : 0;
  }

  if (input.action === 'score') {
    if (match.status === 'completed') {
      throw new Error(
        `Match ${match.matchNumber} is completed. Submit a complete score correction or reopen the match.`
      );
    }
    const validation = validateMatchScores(next.scoring, s1, s2, false);
    if (!validation.valid) {
      throw new Error(validation.error || 'Invalid in-progress score.');
    }
    // Activate this match on its table if it was pending
    if (match.status === 'pending') {
      for (const m of next.matches) {
        if (m.id !== match.id && m.table === match.table && m.status === 'in_progress') {
          m.status = 'pending';
        }
      }
      match.status = 'in_progress';
    }
    match.score1 = s1;
    match.score2 = s2;
    next.updatedAt = new Date().toISOString();
    return reconcileBracket(next);
  }

  // input.action === 'complete' (also handles score correction on an already-completed match)
  const validation = validateMatchScores(next.scoring, s1, s2, true);
  if (!validation.valid || !validation.winnerSlot) {
    throw new Error(validation.error || 'Cannot complete match without a valid winner.');
  }

  const previousWinner = match.winner;
  const newWinner = validation.winnerSlot === 1 ? match.player1 : match.player2;

  match.score1 = s1;
  match.score2 = s2;
  match.status = 'completed';
  match.winner = newWinner;
  match.completedAt = new Date().toISOString();

  if (previousWinner !== newWinner) {
    resetDownstreamFrom(matchMap, match);
  }

  next.updatedAt = new Date().toISOString();
  return reconcileBracket(next);
}

export function getTournamentProgress(state: TournamentState): {
  completed: number;
  total: number;
  inProgress: number;
  currentRoundLabel: string;
} {
  const completed = state.matches.filter((m) => m.status === 'completed').length;
  const inProgress = state.matches.filter((m) => m.status === 'in_progress').length;
  const total = state.matches.length;

  if (state.champion) {
    return {
      completed,
      total,
      inProgress,
      currentRoundLabel: 'Tournament Complete',
    };
  }

  for (const roundKey of ROUND_ORDER) {
    const roundMatches = state.matches.filter((m) => m.round === roundKey);
    const anyIncomplete = roundMatches.some((m) => m.status !== 'completed');
    const anyReadyOrActive = roundMatches.some(
      (m) => m.status === 'in_progress' || (m.player1 && m.player2 && m.status === 'pending')
    );
    if (anyIncomplete && anyReadyOrActive) {
      return {
        completed,
        total,
        inProgress,
        currentRoundLabel: ROUND_LABELS[roundKey],
      };
    }
  }

  return {
    completed,
    total,
    inProgress,
    currentRoundLabel: ROUND_LABELS.opening,
  };
}

export function getTableSpotlightMatch(state: TournamentState, table: 1 | 2): Match | null {
  const tableMatches = state.matches.filter((m) => m.table === table);
  const active = tableMatches.find((m) => m.status === 'in_progress');
  if (active) return active;

  // Next ready match on this table, ordered by round order then matchNumber
  for (const roundKey of ROUND_ORDER) {
    const ready = tableMatches.find(
      (m) => m.round === roundKey && m.status === 'pending' && m.player1 && m.player2
    );
    if (ready) return ready;
  }

  return null;
}

export function getUpcomingReadyMatches(state: TournamentState, excludeIds: string[] = []): Match[] {
  const excluded = new Set(excludeIds);
  const result: Match[] = [];
  for (const roundKey of ROUND_ORDER) {
    const ready = state.matches
      .filter(
        (m) =>
          m.round === roundKey &&
          m.status === 'pending' &&
          m.player1 &&
          m.player2 &&
          !excluded.has(m.id)
      )
      .sort((a, b) => a.matchNumber - b.matchNumber);
    result.push(...ready);
  }
  return result;
}
