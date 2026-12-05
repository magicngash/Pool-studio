import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  applyMatchUpdate,
  createTournament,
  getRequiredWinningFrames,
  validateMatchScores,
} from '../src/shared/tournament.ts';
import { createCueMasterApp } from '../src/server/app.ts';

function make32Players(): string[] {
  return Array.from({ length: 32 }, (_, i) => `Player ${String(i + 1).padStart(2, '0')}`);
}

test('Test 1: Tournament creation — 32 players, 31 matches, round counts & table allocation', () => {
  const players = make32Players();
  const t = createTournament('Friday Open', players, { mode: 'race_to', targetFrames: 5 });

  assert.equal(t.players.length, 32);
  assert.equal(t.matches.length, 31);
  assert.equal(t.champion, null);

  const byRound = (round: string) => t.matches.filter((m) => m.round === round);
  assert.equal(byRound('opening').length, 16);
  assert.equal(byRound('round_of_16').length, 8);
  assert.equal(byRound('quarter_finals').length, 4);
  assert.equal(byRound('semi_finals').length, 2);
  assert.equal(byRound('final').length, 1);

  // Opening table allocation: M1-M8 on Table 1, M9-M16 on Table 2
  for (let i = 1; i <= 16; i++) {
    const m = t.matches.find((x) => x.id === `R1-M${i}`)!;
    assert.equal(m.table, i <= 8 ? 1 : 2);
  }

  // Subsequent table allocations
  const r16 = byRound('round_of_16');
  assert.equal(r16.filter((m) => m.table === 1).length, 4);
  assert.equal(r16.filter((m) => m.table === 2).length, 4);

  const qf = byRound('quarter_finals');
  assert.equal(qf.filter((m) => m.table === 1).length, 2);
  assert.equal(qf.filter((m) => m.table === 2).length, 2);

  const sf = byRound('semi_finals');
  assert.equal(sf.filter((m) => m.table === 1).length, 1);
  assert.equal(sf.filter((m) => m.table === 2).length, 1);

  const finalMatch = byRound('final')[0];
  assert.equal(finalMatch.table, 1);
});

test('Test 2: Cross-table progression from Opening Round to Round of 16', () => {
  let t = createTournament('Cross-Table Check', make32Players(), {
    mode: 'race_to',
    targetFrames: 3,
  });

  // Complete all 16 opening matches: player1 wins M1..M8, player2 wins M9..M16
  for (let i = 1; i <= 16; i++) {
    const p1Wins = i <= 8;
    t = applyMatchUpdate(t, {
      matchId: `R1-M${i}`,
      action: 'complete',
      score1: p1Wins ? 3 : 1,
      score2: p1Wins ? 1 : 3,
    });
  }

  for (let k = 1; k <= 8; k++) {
    const openingLeft = t.matches.find((m) => m.id === `R1-M${k}`)!;
    const openingRight = t.matches.find((m) => m.id === `R1-M${k + 8}`)!;
    const r16Match = t.matches.find((m) => m.id === `R2-M${k}`)!;

    assert.equal(
      r16Match.player1,
      openingLeft.winner,
      `R2-M${k} player1 must be winner of R1-M${k}`
    );
    assert.equal(
      r16Match.player2,
      openingRight.winner,
      `R2-M${k} player2 must be winner of R1-M${k + 8}`
    );
  }
});

test('Test 3: Full 31-match knockout completion yields exactly one champion', () => {
  let t = createTournament('Full Bracket Run', make32Players(), {
    mode: 'best_of',
    targetFrames: 5,
  });

  for (const m of t.matches) {
    t = applyMatchUpdate(t, {
      matchId: m.id,
      action: 'complete',
      score1: 3,
      score2: 2,
    });
  }

  assert.equal(t.matches.filter((m) => m.status === 'completed').length, 31);
  assert.ok(t.champion, 'Champion must be crowned');
  const finalMatch = t.matches.find((m) => m.id === 'R5-M1')!;
  assert.equal(t.champion, finalMatch.winner);
  assert.equal(t.champion, 'Player 01');
});

test('Test 4: Scoring modes validation — race_to, single_game, best_of (3,5,7,9) & tie rejection', () => {
  // Race to 5
  const race5 = { mode: 'race_to' as const, targetFrames: 5 };
  assert.equal(getRequiredWinningFrames(race5), 5);
  assert.equal(validateMatchScores(race5, 5, 3, true).valid, true);
  assert.equal(validateMatchScores(race5, 4, 4, true).valid, false);
  assert.equal(validateMatchScores(race5, 3, 2, true).valid, false);
  assert.equal(validateMatchScores(race5, 5, 5, false).valid, false);
  assert.equal(validateMatchScores(race5, 6, 2, true).valid, false);

  // Single game
  const single = { mode: 'single_game' as const, targetFrames: 1 };
  assert.equal(getRequiredWinningFrames(single), 1);
  assert.equal(validateMatchScores(single, 1, 0, true).valid, true);
  assert.equal(validateMatchScores(single, 0, 1, true).valid, true);
  assert.equal(validateMatchScores(single, 0, 0, true).valid, false);
  assert.equal(validateMatchScores(single, 1, 1, true).valid, false);

  // Best of 3, 5, 7, 9
  const expectedReq: Record<number, number> = { 3: 2, 5: 3, 7: 4, 9: 5 };
  for (const bo of [3, 5, 7, 9]) {
    const cfg = { mode: 'best_of' as const, targetFrames: bo };
    const req = expectedReq[bo];
    assert.equal(getRequiredWinningFrames(cfg), req);
    assert.equal(validateMatchScores(cfg, req, req - 1, true).valid, true);
    assert.equal(validateMatchScores(cfg, req - 1, req - 1, true).valid, false);
    assert.equal(validateMatchScores(cfg, req + 1, 0, true).valid, false);
  }

  // Ensure tied score throws in applyMatchUpdate and does not advance
  const t = createTournament('Tie Guard', make32Players(), race5);
  assert.throws(() => {
    applyMatchUpdate(t, {
      matchId: 'R1-M1',
      action: 'complete',
      score1: 4,
      score2: 4,
    });
  }, /tie|5 frames/i);
  assert.equal(t.matches.find((m) => m.id === 'R2-M1')!.player1, null);
});

test('Test 5: Score correction invalidates dependent downstream matches and preserves unaffected ones', () => {
  let t = createTournament('Correction Test', make32Players(), {
    mode: 'race_to',
    targetFrames: 3,
  });

  // Complete entire tournament with player1 winning every match
  for (const m of t.matches) {
    t = applyMatchUpdate(t, {
      matchId: m.id,
      action: 'complete',
      score1: 3,
      score2: 1,
    });
  }
  assert.equal(t.champion, 'Player 01');

  // Same-winner score correction (3-1 -> 3-2) must preserve downstream bracket & champion
  t = applyMatchUpdate(t, {
    matchId: 'R1-M1',
    action: 'complete',
    score1: 3,
    score2: 2,
  });
  assert.equal(t.champion, 'Player 01');
  assert.equal(t.matches.find((m) => m.id === 'R2-M1')!.status, 'completed');

  // Winner-changing correction on R1-M1: Player 02 beats Player 01
  t = applyMatchUpdate(t, {
    matchId: 'R1-M1',
    action: 'complete',
    score1: 1,
    score2: 3,
  });

  // R2-M1 must now have Player 02 vs Player 17 (Player 17 from unaffected R1-M9 is preserved!)
  const r2m1 = t.matches.find((m) => m.id === 'R2-M1')!;
  assert.equal(r2m1.player1, 'Player 02');
  assert.equal(r2m1.player2, 'Player 17');
  assert.equal(r2m1.status, 'pending');
  assert.equal(r2m1.score1, 0);
  assert.equal(r2m1.score2, 0);
  assert.equal(r2m1.winner, null);

  // Downstream path R3-M1, R4-M1, R5-M1 must be invalidated & champion cleared
  const r3m1 = t.matches.find((m) => m.id === 'R3-M1')!;
  const r4m1 = t.matches.find((m) => m.id === 'R4-M1')!;
  const r5m1 = t.matches.find((m) => m.id === 'R5-M1')!;
  assert.equal(r3m1.player1, null);
  assert.equal(r3m1.status, 'pending');
  assert.equal(r4m1.player1, null);
  assert.equal(r4m1.status, 'pending');
  assert.equal(r5m1.player1, null);
  assert.equal(r5m1.status, 'pending');
  assert.equal(t.champion, null);

  // Unaffected right-side matches (e.g. R2-M5, R3-M3, R4-M2) remain completed!
  assert.equal(t.matches.find((m) => m.id === 'R2-M5')!.status, 'completed');
  assert.equal(t.matches.find((m) => m.id === 'R3-M3')!.status, 'completed');
  assert.equal(t.matches.find((m) => m.id === 'R4-M2')!.status, 'completed');
  assert.equal(r5m1.player2, 'Player 09'); // unaffected Semi-final 2 winner preserved!

  // Re-play the invalidated left-side matches (R2-M1 -> R3-M1 -> R4-M1 -> R5-M1)
  for (const id of ['R2-M1', 'R3-M1', 'R4-M1', 'R5-M1']) {
    t = applyMatchUpdate(t, {
      matchId: id,
      action: 'complete',
      score1: 3,
      score2: 0,
    });
  }
  assert.equal(t.champion, 'Player 02');
});

test('Tests 6 & 7: Live SSE updates, HTTP API, JSON persistence across server restart, backup/restore & reset guard', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cuemaster-test-'));
  const dataFile = path.join(tmpDir, 'tournament.json');

  // Boot Server 1
  const srv1 = createCueMasterApp({ dataFilePath: dataFile, port: 0 });
  const httpServer1 = http.createServer(srv1.app);
  await new Promise<void>((resolve) => httpServer1.listen(0, '127.0.0.1', resolve));
  const addr1 = httpServer1.address() as { port: number };
  const baseUrl1 = `http://127.0.0.1:${addr1.port}`;

  // Connect real SSE listener simulating Smart TV browser
  const receivedSseEvents: Array<{ name: string | null; m1Score1: number | null }> = [];
  const sseReq = await new Promise<http.ClientRequest>((resolve, reject) => {
    const req = http.get(`${baseUrl1}/api/events`, (res) => {
      assert.equal(res.statusCode, 200);
      let buffer = '';
      res.on('data', (chunk: Buffer) => {
        buffer += chunk.toString('utf-8');
        const frames = buffer.split('\n\n');
        buffer = frames.pop() ?? '';
        for (const frame of frames) {
          const dataLine = frame
            .split('\n')
            .find((line) => line.startsWith('data: '));
          if (dataLine) {
            const payload = JSON.parse(dataLine.slice(6));
            const t = payload.tournament;
            receivedSseEvents.push({
              name: t ? t.name : null,
              m1Score1: t ? t.matches[0].score1 : null,
            });
          }
        }
      });
      resolve(req);
    });
    req.on('error', reject);
  });

  try {
    // 1. Create tournament via POST /api/tournament
    const createRes = await fetch(`${baseUrl1}/api/tournament`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'SSE & Persistence Open',
        players: make32Players(),
        scoring: { mode: 'race_to', targetFrames: 5 },
      }),
    });
    assert.equal(createRes.status, 201);

    // 2. Update live score via PATCH /api/tournament/matches/R1-M1
    const patchRes = await fetch(`${baseUrl1}/api/tournament/matches/R1-M1`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'score', score1: 3, score2: 2 }),
    });
    assert.equal(patchRes.status, 200);

    // Wait briefly for SSE frames to flush
    await new Promise((r) => setTimeout(r, 100));

    assert.ok(
      receivedSseEvents.some((e) => e.name === 'SSE & Persistence Open' && e.m1Score1 === 3),
      'Smart TV SSE stream must receive live score update without page refresh'
    );

    // 3. Verify reset rejects without confirmation
    const badReset = await fetch(`${baseUrl1}/api/tournament/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirm: false }),
    });
    assert.equal(badReset.status, 400);

    // 4. Verify backup endpoint returns valid JSON
    const backupRes = await fetch(`${baseUrl1}/api/tournament/backup`);
    assert.equal(backupRes.status, 200);
    const backupJson = await backupRes.json();
    assert.equal(backupJson.tournament.matches.length, 31);
  } finally {
    sseReq.destroy();
    srv1.closeSseClients();
    await new Promise<void>((resolve) => httpServer1.close(() => resolve()));
  }

  // Boot Server 2 pointing at the same dataFile (simulating laptop/server restart)
  const srv2 = createCueMasterApp({ dataFilePath: dataFile, port: 0 });
  const httpServer2 = http.createServer(srv2.app);
  await new Promise<void>((resolve) => httpServer2.listen(0, '127.0.0.1', resolve));
  const addr2 = httpServer2.address() as { port: number };
  const baseUrl2 = `http://127.0.0.1:${addr2.port}`;

  try {
    const restoredRes = await fetch(`${baseUrl2}/api/tournament`);
    assert.equal(restoredRes.status, 200);
    const restoredData = await restoredRes.json();
    assert.ok(restoredData.tournament);
    assert.equal(restoredData.tournament.name, 'SSE & Persistence Open');
    assert.equal(restoredData.tournament.matches[0].score1, 3);
    assert.equal(restoredData.tournament.matches[0].score2, 2);
    assert.equal(restoredData.tournament.matches[0].status, 'in_progress');
  } finally {
    srv2.closeSseClients();
    await new Promise<void>((resolve) => httpServer2.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
