import { useEffect, useMemo, useState } from 'react';
import { applyMove, createGame, GameState, Loadout, Move } from '@skillchess/engine';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, History } from 'lucide-react';
import { ChessBoard } from '../components/ChessBoard.js';
import { getSavedToken, getWsUrl } from '../net/socket.js';
import { useSessionStore } from '../stores/sessionStore.js';

interface SummaryGame {
  id: string;
  result: string | null;
  termination: string | null;
  timeControl: string;
  startedAt: string;
  loadoutWhite: Loadout;
  loadoutBlack: Loadout;
}

interface DetailedGame extends SummaryGame {
  moves: { ply: number; move: Move; notation: string; clockMsAfter: number }[];
}

export function HistoryPage() {
  const { lang } = useSessionStore();
  const [games, setGames] = useState<SummaryGame[]>([]);
  const [selected, setSelected] = useState<DetailedGame | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  const apiBase = (import.meta.env.VITE_API_URL as string | undefined) || getWsUrl();

  useEffect(() => {
    const token = getSavedToken();
    if (!token) {
      setLoading(false);
      return;
    }
    fetch(`${apiBase}/me/games`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : { games: [] }))
      .then((data: { games?: SummaryGame[] }) => {
        setGames(data.games ?? []);
      })
      .catch(() => setGames([]))
      .finally(() => setLoading(false));
  }, [apiBase]);

  const loadReplay = async (gameId: string) => {
    const res = await fetch(`${apiBase}/games/${gameId}`);
    if (!res.ok) return;
    const data = (await res.json()) as { game: DetailedGame };
    setSelected(data.game);
    setStepIndex(0);
  };

  const replayStates = useMemo<GameState[]>(() => {
    if (!selected) return [];
    const states: GameState[] = [createGame(selected.loadoutWhite, selected.loadoutBlack)];
    let cur = states[0];
    for (const m of selected.moves) {
      try {
        cur = applyMove(cur, m.move);
        states.push(cur);
      } catch {
        break;
      }
    }
    return states;
  }, [selected]);

  const currentState = replayStates[stepIndex] ?? null;
  const lastMove =
    stepIndex > 0 && selected?.moves[stepIndex - 1]
      ? {
          from: selected.moves[stepIndex - 1].move.from,
          to: selected.moves[stepIndex - 1].move.to,
        }
      : null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 flex items-center gap-2.5">
        <History className="h-6 w-6 text-amber-400" />
        <h1 className="text-2xl font-bold text-white">
          {lang === 'vi' ? 'Lịch sử ván đấu & Xem lại (Replay)' : 'Match History & Replay'}
        </h1>
      </div>

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        {/* Game List */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          {loading ? (
            <p className="text-xs text-slate-400">Loading...</p>
          ) : games.length === 0 ? (
            <p className="text-xs text-slate-400">
              {lang === 'vi'
                ? 'Chưa có ván đấu online nào. Hãy chơi 1 trận ở mục Online!'
                : 'No online games recorded yet. Play a match in Online mode!'}
            </p>
          ) : (
            <div className="space-y-2">
              {games.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => void loadReplay(g.id)}
                  className={`w-full rounded-xl border p-3 text-left text-xs transition ${
                    selected?.id === g.id
                      ? 'border-amber-400 bg-amber-500/10'
                      : 'border-slate-800 bg-slate-950/60 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold text-slate-100">
                    <span>{g.result ?? 'Playing'}</span>
                    <span className="font-mono text-slate-400">{g.timeControl}</span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                    <span className="uppercase">{g.termination ?? '-'}</span>
                    <span>{new Date(g.startedAt).toLocaleDateString()}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Replay Viewer */}
        <div className="flex flex-col items-center gap-4">
          {currentState && selected ? (
            <>
              <ChessBoard
                override={{
                  state: currentState,
                  selectedSq: null,
                  legalFromSelected: [],
                  lastMove,
                  flipped: false,
                  onSelectSquare: () => {},
                  alreadySanitized: true,
                }}
              />
              <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-4 py-2">
                <button
                  type="button"
                  onClick={() => setStepIndex(0)}
                  className="rounded p-1.5 text-slate-300 hover:bg-slate-800"
                >
                  <ChevronsLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                  className="rounded p-1.5 text-slate-300 hover:bg-slate-800"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="px-3 font-mono text-xs text-amber-200">
                  Ply {stepIndex} / {replayStates.length - 1}
                </span>
                <button
                  type="button"
                  onClick={() => setStepIndex((i) => Math.min(replayStates.length - 1, i + 1))}
                  className="rounded p-1.5 text-slate-300 hover:bg-slate-800"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setStepIndex(replayStates.length - 1)}
                  className="rounded p-1.5 text-slate-300 hover:bg-slate-800"
                >
                  <ChevronsRight className="h-4 w-4" />
                </button>
              </div>
            </>
          ) : (
            <div className="flex h-80 w-full items-center justify-center rounded-2xl border border-dashed border-slate-800 text-sm text-slate-500">
              {lang === 'vi'
                ? 'Chọn một ván đấu bên trái để xem lại từng nước đi.'
                : 'Select a game on the left to replay move-by-move.'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
