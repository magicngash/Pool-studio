import { useEffect, useState } from 'react';
import type { Match, MatchUpdateInput, ScoringConfig, TournamentState } from '../shared/tournament.ts';

export interface NetworkInfo {
  port: number;
  hostname: string;
  localUrl: string;
  localTvUrl: string;
  lanIps: string[];
  lanDashboardUrls: string[];
  lanTvUrls: string[];
  requestHost: string | null;
  dataFilePath: string;
}

export type StreamConnectionStatus = 'connecting' | 'live' | 'reconnecting' | 'disconnected';

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
        ? data.error
        : `Request failed with status ${res.status}`;
    throw new Error(message);
  }
  return data as T;
}

export async function fetchTournament(): Promise<TournamentState | null> {
  const res = await fetch('/api/tournament', { cache: 'no-store' });
  const data = await parseJsonResponse<{ tournament: TournamentState | null }>(res);
  return data.tournament;
}

export async function createTournamentApi(payload: {
  name: string;
  players: string[];
  scoring: ScoringConfig;
}): Promise<TournamentState> {
  const res = await fetch('/api/tournament', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonResponse<{ tournament: TournamentState }>(res);
  return data.tournament;
}

export async function updateMatchApi(
  matchId: string,
  payload: Omit<MatchUpdateInput, 'matchId'>
): Promise<{ tournament: TournamentState; match: Match | null }> {
  const res = await fetch(`/api/tournament/matches/${encodeURIComponent(matchId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<{ tournament: TournamentState; match: Match | null }>(res);
}

export async function resetTournamentApi(): Promise<void> {
  const res = await fetch('/api/tournament/reset', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ confirm: true }),
  });
  await parseJsonResponse<{ ok: boolean }>(res);
}

export async function restoreTournamentApi(payload: unknown): Promise<TournamentState> {
  const res = await fetch('/api/tournament/restore', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonResponse<{ tournament: TournamentState }>(res);
  return data.tournament;
}

export async function fetchNetworkInfo(): Promise<NetworkInfo> {
  const res = await fetch('/api/network', { cache: 'no-store' });
  return parseJsonResponse<NetworkInfo>(res);
}

export function useTournamentStream(): {
  tournament: TournamentState | null;
  setTournament: (t: TournamentState | null) => void;
  loading: boolean;
  loadError: string | null;
  connectionStatus: StreamConnectionStatus;
} {
  const [tournament, setTournament] = useState<TournamentState | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<StreamConnectionStatus>('connecting');

  useEffect(() => {
    let active = true;
    let eventSource: EventSource | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const loadInitial = async () => {
      try {
        const initial = await fetchTournament();
        if (!active) return;
        setTournament(initial);
        setLoadError(null);
      } catch (err) {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Unable to reach CueMaster server.');
      } finally {
        if (active) setLoading(false);
      }
    };

    const connectSse = () => {
      if (!active) return;
      setConnectionStatus((prev) => (prev === 'live' ? 'reconnecting' : 'connecting'));

      eventSource = new EventSource('/api/events');

      eventSource.onopen = () => {
        if (!active) return;
        setConnectionStatus('live');
        setLoadError(null);
      };

      eventSource.addEventListener('state', (event: MessageEvent) => {
        if (!active) return;
        try {
          const parsed = JSON.parse(event.data) as { tournament: TournamentState | null };
          setTournament(parsed.tournament);
          setLoadError(null);
          setLoading(false);
          setConnectionStatus('live');
        } catch {
          // Ignore malformed event frame
        }
      });

      eventSource.onerror = () => {
        if (!active) return;
        setConnectionStatus('reconnecting');
        eventSource?.close();
        eventSource = null;
        if (reconnectTimer) clearTimeout(reconnectTimer);
        reconnectTimer = setTimeout(() => {
          void loadInitial();
          connectSse();
        }, 2500);
      };
    };

    void loadInitial();
    connectSse();

    return () => {
      active = false;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      eventSource?.close();
    };
  }, []);

  return { tournament, setTournament, loading, loadError, connectionStatus };
}
