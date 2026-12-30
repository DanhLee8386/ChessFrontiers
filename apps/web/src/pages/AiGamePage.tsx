import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AiDifficulty,
  applyMove,
  Color,
  createGame,
  DEFAULT_LOADOUT,
  GameState,
  getStatus,
  isInCheck,
  legalMovesFrom,
  Loadout,
  Move,
  opposite,
  PieceType,
  PromoPieceType,
  sanitizeStateForPlayer,
  Sq,
  toNotation,
} from '@skillchess/engine';
import { getSkillsMetadataForPiece } from '@skillchess/skill-data';
import {
  AlertTriangle,
  Bot,
  Crown,
  EyeOff,
  Flag,
  Loader2,
  RotateCcw,
  Sparkles,
  Swords,
  Trophy,
} from 'lucide-react';
import { ChessBoard } from '../components/ChessBoard.js';
import { MatchLayout } from '../components/MatchLayout.js';
import { MatchSkillPanel, MatchSkillsModal } from '../components/MatchSkillInspector.js';
import { PieceSvg } from '../components/PieceSvg.js';
import { TRANSLATIONS } from '../i18n/translations.js';
import { useLoadoutStore } from '../stores/loadoutStore.js';
import { useSessionStore } from '../stores/sessionStore.js';
import { playSound } from '../utils/sound.js';
import type { AiWorkerResponse } from '../workers/ai.worker.js';

const PIECE_ORDER: PieceType[] = ['K', 'Q', 'R', 'B', 'N', 'P'];
const PROMOS: PromoPieceType[] = ['Q', 'R', 'B', 'N'];

function makeRandomLoadout(): Loadout {
  const out = { ...DEFAULT_LOADOUT };
  for (const pt of PIECE_ORDER) {
    const opts = getSkillsMetadataForPiece(pt);
    if (opts.length > 0) {
      out[pt] = opts[Math.floor(Math.random() * opts.length)].id;
    }
  }
  return out;
}

export function AiGamePage() {
  const { lang, soundEnabled } = useSessionStore();
  const t = TRANSLATIONS[lang];
  const { loadouts } = useLoadoutStore();

  const [difficulty, setDifficulty] = useState<AiDifficulty>('medium');
  const [playerColor, setPlayerColor] = useState<Color>('w');
  const [aiRandomLoadout, setAiRandomLoadout] = useState(true);

  const [state, setState] = useState<GameState | null>(null);
  const [selectedSq, setSelectedSq] = useState<Sq | null>(null);
  const [legalFromSelected, setLegalFromSelected] = useState<Move[]>([]);
  const [lastMove, setLastMove] = useState<{ from: Sq; to: Sq } | null>(null);
  const [history, setHistory] = useState<{ ply: number; notation: string }[]>([]);
  const [result, setResult] = useState<{ winner: Color | 'draw'; reason: string } | null>(null);
  const [aiThinking, setAiThinking] = useState(false);
  const [pendingPromotion, setPendingPromotion] = useState<Move[] | null>(null);
  const [pendingCrown, setPendingCrown] = useState<{ crown: Move; normal?: Move } | null>(null);
  const [skillsModalOpen, setSkillsModalOpen] = useState(false);

  const workerRef = useRef<Worker | null>(null);

  useEffect(() => {
    const worker = new Worker(new URL('../workers/ai.worker.ts', import.meta.url), {
      type: 'module',
    });
    workerRef.current = worker;
    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  const applyAndAdvance = (cur: GameState, move: Move) => {
    const notation = toNotation(cur, move);
    const next = applyMove(cur, move);
    const status = getStatus(next);

    if (status.state !== 'playing') {
      playSound('gameover', soundEnabled);
    } else if (move.kind === 'crown' || move.kind === 'swap') {
      playSound('skill', soundEnabled);
    } else if (isInCheck(next, next.turn)) {
      playSound('check', soundEnabled);
    } else if (move.kind === 'capture' || move.kind === 'enPassant') {
      playSound('capture', soundEnabled);
    } else {
      playSound('move', soundEnabled);
    }

    setState(next);
    setSelectedSq(null);
    setLegalFromSelected([]);
    setLastMove({ from: move.from, to: move.to });
    setHistory((h) => [...h, { ply: h.length + 1, notation }]);
    setPendingPromotion(null);
    setPendingCrown(null);

    if (status.state === 'checkmate') {
      setResult({ winner: status.winner, reason: 'checkmate' });
    } else if (status.state === 'draw') {
      setResult({ winner: 'draw', reason: status.reason });
    }
  };

  // Trigger AI Web Worker whenever it's the AI's turn
  useEffect(() => {
    if (!state || result) return;
    const aiColor = opposite(playerColor);
    if (state.turn !== aiColor) return;

    const worker = workerRef.current;
    if (!worker) return;

    setAiThinking(true);
    const handleMsg = (e: MessageEvent<AiWorkerResponse>) => {
      setAiThinking(false);
      if (e.data.move) {
        applyAndAdvance(state, e.data.move);
      }
    };
    worker.onmessage = handleMsg;
    worker.postMessage({ state, difficulty });
  }, [state, result, playerColor, difficulty]);

  const startAiMatch = () => {
    const aiLoadout = aiRandomLoadout ? makeRandomLoadout() : { ...DEFAULT_LOADOUT };
    const wLoadout = playerColor === 'w' ? loadouts.w : aiLoadout;
    const bLoadout = playerColor === 'b' ? loadouts.w : aiLoadout;
    const initial = createGame(wLoadout, bLoadout);
    setState(initial);
    setSelectedSq(null);
    setLegalFromSelected([]);
    setLastMove(null);
    setHistory([]);
    setResult(null);
    setAiThinking(false);
    setPendingPromotion(null);
    setPendingCrown(null);
  };

  const handleSelectSquare = (sq: Sq) => {
    if (!state || result || aiThinking || state.turn !== playerColor) return;

    if (selectedSq !== null) {
      const matching = legalFromSelected.filter((m) => m.to === sq);
      if (matching.length > 0) {
        const crown = matching.find((m) => m.kind === 'crown');
        if (crown) {
          setPendingCrown({ crown, normal: matching.find((m) => m.kind !== 'crown') });
          return;
        }
        const promos = matching.filter((m) => m.kind === 'promotion');
        if (promos.length > 0) {
          setPendingPromotion(promos);
          return;
        }
        applyAndAdvance(state, matching[0]);
        return;
      }
    }

    const piece = state.board[sq];
    if (piece && piece.color === playerColor) {
      if (selectedSq === sq) {
        setSelectedSq(null);
        setLegalFromSelected([]);
      } else {
        setSelectedSq(sq);
        setLegalFromSelected(legalMovesFrom(state, sq));
      }
    } else {
      setSelectedSq(null);
      setLegalFromSelected([]);
    }
  };

  // === SETUP SCREEN ===
  if (!state) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/20 text-violet-300">
            <Bot className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">
              {lang === 'vi' ? 'Đấu với Máy (AI Web Worker)' : 'Play vs AI (Web Worker)'}
            </h1>
            <p className="text-sm text-slate-400">
              {lang === 'vi'
                ? 'Thuật toán Minimax + Alpha-Beta chạy nền mượt mà với 3 mức độ khó.'
                : 'Minimax + Alpha-Beta running in a background Web Worker with 3 difficulty levels.'}
            </p>
          </div>
        </div>

        <div className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/80 p-6">
          <div>
            <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-400">
              {lang === 'vi' ? 'Độ khó AI' : 'AI Difficulty'}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['easy', 'medium', 'hard'] as AiDifficulty[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficulty(d)}
                  className={`rounded-xl py-2.5 text-sm font-bold transition ${
                    difficulty === d
                      ? 'bg-violet-500 text-white'
                      : 'border border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {d === 'easy'
                    ? lang === 'vi'
                      ? 'Dễ (Depth 1)'
                      : 'Easy (Depth 1)'
                    : d === 'medium'
                      ? lang === 'vi'
                        ? 'Trung bình (Depth 2)'
                        : 'Medium (Depth 2)'
                      : lang === 'vi'
                        ? 'Khó (Depth 3)'
                        : 'Hard (Depth 3)'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-400">
                {lang === 'vi' ? 'Màu quân của bạn' : 'Your Color'}
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['w', 'b'] as Color[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setPlayerColor(c)}
                    className={`rounded-xl py-2 text-xs font-bold ${
                      playerColor === c
                        ? 'bg-amber-500 text-slate-950'
                        : 'border border-slate-700 bg-slate-950 text-slate-300'
                    }`}
                  >
                    {c === 'w' ? t.white : t.black}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-400">
                {lang === 'vi' ? 'Bộ kỹ năng của AI' : 'AI Loadout'}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAiRandomLoadout(true)}
                  className={`rounded-xl py-2 text-xs font-bold ${
                    aiRandomLoadout
                      ? 'bg-amber-500 text-slate-950'
                      : 'border border-slate-700 bg-slate-950 text-slate-300'
                  }`}
                >
                  {t.randomize}
                </button>
                <button
                  type="button"
                  onClick={() => setAiRandomLoadout(false)}
                  className={`rounded-xl py-2 text-xs font-bold ${
                    !aiRandomLoadout
                      ? 'bg-amber-500 text-slate-950'
                      : 'border border-slate-700 bg-slate-950 text-slate-300'
                  }`}
                >
                  {t.resetDefault}
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-slate-800 pt-4">
            <Link to="/loadout" className="text-xs font-semibold text-amber-300 hover:underline">
              {t.backToLoadout} →
            </Link>
            <button
              type="button"
              onClick={startAiMatch}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-extrabold text-slate-950 hover:bg-amber-400"
            >
              <Swords className="h-4 w-4" />
              {t.readyBattle}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // === LIVE GAME ===
  const view = sanitizeStateForPlayer(state, playerColor);
  const aiColor = opposite(playerColor);
  const inCheck = !result && isInCheck(state, state.turn);

  // Group history into pairs (White + Black)
  const movePairs: { moveNum: number; w?: string; b?: string }[] = [];
  for (let i = 0; i < history.length; i += 2) {
    movePairs.push({
      moveNum: i / 2 + 1,
      w: history[i]?.notation,
      b: history[i + 1]?.notation,
    });
  }

  return (
    <MatchLayout
      leftPanel={
        <MatchSkillPanel
          state={state}
          viewerColor={playerColor}
          opponentInvisibleCount={view.opponentInvisibleCount}
          labels={{
            [playerColor]: lang === 'vi' ? 'Bạn' : 'You',
            [aiColor]: `AI`,
          }}
          onOpenCompare={() => setSkillsModalOpen(true)}
        />
      }
      topBar={
        <div
          className={`flex h-10 items-center justify-between gap-2 rounded-lg border px-3 ${
            !result && state.turn === aiColor
              ? 'border-violet-400/70 bg-violet-500/10'
              : 'border-slate-800 bg-slate-900/70'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2">
            <Bot className="h-4 w-4 shrink-0 text-violet-300" />
            <span className="truncate text-sm font-bold text-white">
              AI ({difficulty.toUpperCase()}) — {aiColor === 'w' ? t.whiteShort : t.blackShort}
            </span>
            {inCheck && state.turn === aiColor && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded bg-rose-500/20 px-1.5 py-0.5 text-[11px] font-bold text-rose-300">
                <AlertTriangle className="h-3 w-3" />
                {t.inCheck}
              </span>
            )}
            {view.opponentInvisibleCount > 0 && !result && (
              <span
                className="inline-flex shrink-0 items-center gap-1 rounded bg-violet-500/20 px-1.5 py-0.5 text-[11px] font-semibold text-violet-200"
                title={t.invisibleAlert}
              >
                <EyeOff className="h-3 w-3" />
                <span className="hidden sm:inline">{t.stealthActiveLabel}</span>
              </span>
            )}
          </div>
          {aiThinking && (
            <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-violet-300">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {lang === 'vi' ? 'Đang tính...' : 'Thinking...'}
            </span>
          )}
        </div>
      }
      board={
        <ChessBoard
          fitParent
          override={{
            state: view.state,
            selectedSq,
            legalFromSelected,
            lastMove,
            flipped: playerColor === 'b',
            onSelectSquare: handleSelectSquare,
            alreadySanitized: true,
          }}
        />
      }
      bottomBar={
        <div
          className={`flex h-10 items-center justify-between gap-2 rounded-lg border px-3 ${
            !result && state.turn === playerColor
              ? 'border-amber-400/70 bg-amber-500/10'
              : 'border-slate-800 bg-slate-900/70'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2">
            <span
              className={`h-3 w-3 shrink-0 rounded-full border ${
                playerColor === 'w'
                  ? 'border-slate-400 bg-slate-100'
                  : 'border-slate-400 bg-slate-800'
              }`}
            />
            <span className="truncate text-sm font-bold text-white">
              {lang === 'vi' ? 'Bạn' : 'You'} ({playerColor === 'w' ? t.whiteShort : t.blackShort})
            </span>
            {inCheck && state.turn === playerColor && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded bg-rose-500/20 px-1.5 py-0.5 text-[11px] font-bold text-rose-300">
                <AlertTriangle className="h-3 w-3" />
                {t.inCheck}
              </span>
            )}
          </div>
          {!result && state.turn === playerColor && (
            <span className="shrink-0 text-xs font-bold text-amber-300">{t.turn}</span>
          )}
        </div>
      }
      rightPanel={
        <>
          {result && (
            <div className="shrink-0 rounded-xl border border-amber-400/60 bg-gradient-to-br from-amber-500/20 to-slate-900 p-3.5">
              <div className="flex items-center gap-2 text-amber-300">
                <Trophy className="h-5 w-5 shrink-0" />
                <h2 className="text-base font-extrabold">
                  {result.winner === 'draw'
                    ? t.resultDraw
                    : result.winner === playerColor
                      ? t.resultWin
                      : lang === 'vi'
                        ? 'AI chiến thắng'
                        : 'AI Wins'}
                </h2>
              </div>
              <p className="mt-1 text-xs uppercase text-slate-300">{result.reason}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={startAiMatch}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t.playAgain}
                </button>
                <button
                  type="button"
                  onClick={() => setState(null)}
                  className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
                >
                  {lang === 'vi' ? 'Đổi cài đặt' : 'Change Setup'}
                </button>
              </div>
            </div>
          )}

          <div className="shrink-0 rounded-xl border border-slate-800 bg-slate-900/75 p-2.5">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSkillsModalOpen(true)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 lg:hidden"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {t.viewSkillsBtn}
              </button>
              {!result && (
                <button
                  type="button"
                  onClick={() => setResult({ winner: aiColor, reason: 'resign' })}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-950/40 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-900/50"
                >
                  <Flag className="h-3.5 w-3.5" />
                  {t.resign}
                </button>
              )}
            </div>
          </div>

          {/* History (internal scroll only) */}
          <div className="flex min-h-[140px] flex-1 flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900/75 p-2.5 lg:min-h-0">
            <h3 className="mb-1.5 shrink-0 text-xs font-bold uppercase tracking-wider text-slate-400">
              {t.moveHistory}
            </h3>
            {movePairs.length === 0 ? (
              <p className="text-xs text-slate-500">{t.noMovesYet}</p>
            ) : (
              <div className="min-h-0 flex-1 overflow-y-auto pr-1 font-mono text-xs">
                {movePairs.map((pair) => (
                  <div
                    key={pair.moveNum}
                    className="grid grid-cols-[2.1rem_1fr_1fr] items-center rounded px-1.5 py-0.5 odd:bg-slate-950/40"
                  >
                    <span className="text-slate-500">{pair.moveNum}.</span>
                    <span className="text-slate-100">{pair.w ?? ''}</span>
                    <span className="text-slate-300">{pair.b ?? ''}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      }
      modals={
        <>
          <MatchSkillsModal
            open={skillsModalOpen}
            onClose={() => setSkillsModalOpen(false)}
            state={state}
            viewerColor={playerColor}
            opponentInvisibleCount={view.opponentInvisibleCount}
            labels={{
              [playerColor]: lang === 'vi' ? 'Bạn' : 'You',
              [aiColor]: `AI (${difficulty.toUpperCase()})`,
            }}
          />

          {pendingPromotion && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
              <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-5">
                <h3 className="mb-4 text-center text-base font-bold text-amber-200">
                  {t.promotionTitle}
                </h3>
                <div className="grid grid-cols-4 gap-2">
                  {PROMOS.map((pt) => (
                    <button
                      key={pt}
                      type="button"
                      onClick={() => {
                        const chosen = pendingPromotion.find(
                          (m) => m.kind === 'promotion' && m.promo === pt,
                        );
                        if (chosen) applyAndAdvance(state, chosen);
                      }}
                      className="flex flex-col items-center rounded-xl border border-slate-700 bg-slate-800 p-3 hover:border-amber-400"
                    >
                      <PieceSvg type={pt} color={playerColor} className="h-10 w-10" />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setPendingPromotion(null)}
                  className="mt-4 w-full rounded-lg border border-slate-700 py-2 text-xs text-slate-400"
                >
                  {t.cancel}
                </button>
              </div>
            </div>
          )}

          {pendingCrown && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
              <div className="w-full max-w-md rounded-2xl border border-amber-500/50 bg-slate-900 p-6">
                <div className="mb-3 flex items-center gap-2 text-amber-300">
                  <Crown className="h-6 w-6" />
                  <h3 className="text-lg font-bold">{t.crownTitle}</h3>
                </div>
                <p className="mb-5 text-sm text-slate-300">{t.crownDesc}</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => applyAndAdvance(state, pendingCrown.crown)}
                    className="flex-1 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950"
                  >
                    {t.crownConfirm}
                  </button>
                  {pendingCrown.normal && (
                    <button
                      type="button"
                      onClick={() => applyAndAdvance(state, pendingCrown.normal!)}
                      className="flex-1 rounded-xl border border-slate-600 bg-slate-800 px-4 py-2.5 text-sm text-slate-200"
                    >
                      {t.crownNormalCapture}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPendingCrown(null)}
                    className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm text-slate-400"
                  >
                    {t.cancel}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      }
    />
  );
}
