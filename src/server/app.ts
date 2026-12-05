import express, { type Express, type Request, type Response } from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  applyMatchUpdate,
  createTournament,
  reconcileBracket,
  validatePlayers,
  validateScoringConfig,
  type MatchUpdateInput,
  type ScoringConfig,
  type TournamentState,
} from '../shared/tournament.ts';

export interface ServerAppOptions {
  dataFilePath: string;
  port: number;
}

interface StoredPayload {
  tournament: TournamentState | null;
}

function getLanIpv4Addresses(): string[] {
  const interfaces = os.networkInterfaces();
  const ips: string[] = [];

  for (const entries of Object.values(interfaces)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family === 'IPv4' && !info.internal) {
        ips.push(info.address);
      }
    }
  }

  // Prefer common home/venue Wi-Fi subnets first (192.168.x.x, then 10.x.x.x)
  return ips.sort((a, b) => {
    const score = (ip: string) => {
      if (ip.startsWith('192.168.')) return 0;
      if (ip.startsWith('10.')) return 1;
      if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)) return 2;
      return 3;
    };
    return score(a) - score(b);
  });
}

function loadTournamentFromDisk(dataFilePath: string): TournamentState | null {
  try {
    if (!fs.existsSync(dataFilePath)) {
      return null;
    }
    const raw = fs.readFileSync(dataFilePath, 'utf-8').trim();
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as StoredPayload | TournamentState;
    const candidate =
      parsed && typeof parsed === 'object' && 'tournament' in parsed
        ? parsed.tournament
        : (parsed as TournamentState);

    if (!candidate) {
      return null;
    }
    if (!Array.isArray(candidate.matches) || candidate.matches.length !== 31) {
      console.error('[CueMaster] Persisted tournament file has invalid match count; ignoring.');
      return null;
    }
    return reconcileBracket(candidate);
  } catch (err) {
    console.error('[CueMaster] Failed to load tournament file:', err);
    return null;
  }
}

function saveTournamentToDisk(dataFilePath: string, tournament: TournamentState | null): void {
  const dir = path.dirname(dataFilePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${dataFilePath}.tmp`;
  const payload: StoredPayload = { tournament };
  fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf-8');
  fs.renameSync(tmpPath, dataFilePath);
}

export function createCueMasterApp(options: ServerAppOptions): {
  app: Express;
  getState: () => TournamentState | null;
  closeSseClients: () => void;
} {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  let currentTournament: TournamentState | null = loadTournamentFromDisk(options.dataFilePath);
  const sseClients = new Set<Response>();

  const broadcastState = () => {
    const payload = JSON.stringify({ tournament: currentTournament });
    for (const res of sseClients) {
      try {
        res.write(`event: state\ndata: ${payload}\n\n`);
      } catch {
        sseClients.delete(res);
      }
    }
  };

  const keepAliveTimer = setInterval(() => {
    for (const res of sseClients) {
      try {
        res.write(': keepalive\n\n');
      } catch {
        sseClients.delete(res);
      }
    }
  }, 15000);
  keepAliveTimer.unref();

  const closeSseClients = () => {
    clearInterval(keepAliveTimer);
    for (const res of sseClients) {
      try {
        res.end();
      } catch {
        // ignore closed sockets
      }
    }
    sseClients.clear();
  };

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      hasTournament: Boolean(currentTournament),
      updatedAt: currentTournament?.updatedAt ?? null,
    });
  });

  app.get('/api/network', (req: Request, res: Response) => {
    const lanIps = getLanIpv4Addresses();
    const port = options.port;
    const hostname = os.hostname();
    const requestHost = req.headers.host;

    res.json({
      port,
      hostname,
      localUrl: `http://localhost:${port}`,
      localTvUrl: `http://localhost:${port}/tv`,
      lanIps,
      lanDashboardUrls: lanIps.map((ip) => `http://${ip}:${port}`),
      lanTvUrls: lanIps.map((ip) => `http://${ip}:${port}/tv`),
      requestHost: requestHost ?? null,
      dataFilePath: path.resolve(options.dataFilePath),
    });
  });

  app.get('/api/events', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    sseClients.add(res);
    res.write(`event: state\ndata: ${JSON.stringify({ tournament: currentTournament })}\n\n`);

    req.on('close', () => {
      sseClients.delete(res);
    });
  });

  app.get('/api/tournament', (_req: Request, res: Response) => {
    res.json({ tournament: currentTournament });
  });

  app.post('/api/tournament', (req: Request, res: Response) => {
    try {
      const { name, players, scoring } = req.body as {
        name?: string;
        players?: string[];
        scoring?: ScoringConfig;
      };

      if (!name || typeof name !== 'string' || !name.trim()) {
        res.status(400).json({ error: 'Tournament name is required.' });
        return;
      }
      if (!scoring) {
        res.status(400).json({ error: 'Scoring configuration is required.' });
        return;
      }

      const nextTournament = createTournament(name, players ?? [], scoring);
      saveTournamentToDisk(options.dataFilePath, nextTournament);
      currentTournament = nextTournament;
      broadcastState();

      res.status(201).json({ tournament: currentTournament });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create tournament.';
      res.status(400).json({ error: message });
    }
  });

  app.patch('/api/tournament/matches/:matchId', (req: Request, res: Response) => {
    if (!currentTournament) {
      res.status(404).json({ error: 'No active tournament found. Create a tournament first.' });
      return;
    }

    try {
      const { matchId } = req.params;
      const body = req.body as Omit<MatchUpdateInput, 'matchId'>;

      if (!body || !['start', 'score', 'complete', 'reopen'].includes(body.action)) {
        res.status(400).json({ error: 'Invalid match update action.' });
        return;
      }

      const nextTournament = applyMatchUpdate(currentTournament, {
        matchId,
        action: body.action,
        score1: body.score1,
        score2: body.score2,
        winnerSlot: body.winnerSlot,
      });

      saveTournamentToDisk(options.dataFilePath, nextTournament);
      currentTournament = nextTournament;
      broadcastState();

      const updatedMatch = currentTournament.matches.find((m) => m.id === matchId) ?? null;
      res.json({ tournament: currentTournament, match: updatedMatch });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to update match.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/tournament/reset', (req: Request, res: Response) => {
    const { confirm } = (req.body ?? {}) as { confirm?: boolean };
    if (confirm !== true) {
      res.status(400).json({ error: 'Reset requires explicit confirmation.' });
      return;
    }

    try {
      saveTournamentToDisk(options.dataFilePath, null);
      currentTournament = null;
      broadcastState();
      res.json({ ok: true, tournament: null });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to reset tournament.';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/tournament/backup', (_req: Request, res: Response) => {
    if (!currentTournament) {
      res.status(404).json({ error: 'No tournament data available to back up.' });
      return;
    }
    const dateStamp = new Date().toISOString().slice(0, 10);
    const safeName = currentTournament.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'tournament';
    res.setHeader('Content-Type', 'application/json');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="cuemaster-${safeName}-${dateStamp}.json"`
    );
    res.send(JSON.stringify({ tournament: currentTournament }, null, 2));
  });

  app.post('/api/tournament/restore', (req: Request, res: Response) => {
    try {
      const raw = req.body as StoredPayload | TournamentState;
      const candidate =
        raw && typeof raw === 'object' && 'tournament' in raw ? raw.tournament : (raw as TournamentState);

      if (!candidate || typeof candidate !== 'object') {
        res.status(400).json({ error: 'Invalid backup file: missing tournament object.' });
        return;
      }
      if (!candidate.name || typeof candidate.name !== 'string') {
        res.status(400).json({ error: 'Invalid backup file: missing tournament name.' });
        return;
      }
      const playerCheck = validatePlayers(candidate.players);
      if (!playerCheck.valid) {
        res.status(400).json({ error: `Invalid backup file: ${playerCheck.error}` });
        return;
      }
      const scoringError = validateScoringConfig(candidate.scoring);
      if (scoringError) {
        res.status(400).json({ error: `Invalid backup file: ${scoringError}` });
        return;
      }
      if (!Array.isArray(candidate.matches) || candidate.matches.length !== 31) {
        res.status(400).json({ error: 'Invalid backup file: tournament must contain 31 matches.' });
        return;
      }

      const restored = reconcileBracket({
        ...candidate,
        updatedAt: new Date().toISOString(),
      });
      saveTournamentToDisk(options.dataFilePath, restored);
      currentTournament = restored;
      broadcastState();

      res.json({ tournament: currentTournament });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to restore backup.';
      res.status(400).json({ error: message });
    }
  });

  return {
    app,
    getState: () => currentTournament,
    closeSseClients,
  };
}
