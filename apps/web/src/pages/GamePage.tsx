import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Color, isInCheck, sanitizeStateForPlayer } from '@skillchess/engine';
import {
  AlertTriangle,
  Clock,
  EyeOff,
  Flag,
  Handshake,
  Home,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { ChessBoard } from '../components/ChessBoard.js';
import { GameModals } from '../components/GameModals.js';
import { MatchLayout } from '../components/MatchLayout.js';
import { MatchSkillPanel, MatchSkillsModal } from '../components/MatchSkillInspector.js';
import { TRANSLATIONS } from '../i18n/translations.js';
import { TerminationReason, useGameStore } from '../stores/gameStore.js';
import { useLoadoutStore } from '../stores/loadoutStore.js';
import { useSessionStore } from '../stores/sessionStore.js';

function formatClock(ms: number): string {
  const totalSec = Math.ceil(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function GamePage() {
  const navigate = useNavigate();
  const { lang, autoFlip, toggleAutoFlip } = useSessionStore();
  const t = TRANSLATIONS[lang];
  const { loadouts } = useLoadoutStore();
  const {
    state,
    history,
    clocksMs,
    moveClockMs,
    result,
    flipped,
    startLocalGame,
    resign,
    agreeDraw,
    toggleFlip,
    tickClock,
  } = useGameStore();

  const [skillsModalOpen, setSkillsModalOpen] = useState(false);

  // Auto-init if user navigated directly to /game
  useEffect(() => {
    if (!state) {
      startLocalGame(loadouts.w, loadouts.b);
    }
  }, [state, loadouts, startLocalGame]);

  // Real-time clock ticker (200ms resolution)
  useEffect(() => {
    if (!state || result) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      tickClock(now - last);
      last = now;
    }, 200);
    return () => window.clearInterval(id);
  }, [state, result, tickClock]);

  if (!state) return null;

  const { opponentInvisibleCount } = sanitizeStateForPlayer(state, state.turn);
  const inCheck = isInCheck(state, state.turn);
  const topColor: Color = flipped ? 'w' : 'b';
  const bottomColor: Color = flipped ? 'b' : 'w';

  const reasonLabel = (reason: TerminationReason): string => {
    switch (reason) {
      case 'checkmate':
        return t.reasonCheckmate;
      case 'resign':
        return t.reasonResign;
      case 'timeout':
        return t.reasonTimeout;
      case 'move_timeout':
        return t.reasonMoveTimeout;
      case 'stalemate':
        return t.reasonStalemate;
      case 'repetition':
        return t.reasonRepetition;
      case 'fifty':
        return t.reasonFifty;
      case 'insufficient':
        return t.reasonInsufficient;
      case 'agreement':
        return t.reasonAgreement;
    }
  };

  const renderPlayerBar = (color: Color) => {
    const isActive = !result && state.turn === color;
    const lowTime = clocksMs[color] < 60_000;
    const lowShot = isActive && moveClockMs < 15_000;
    return (
      <div
        className={`flex h-10 items-center justify-between gap-2 rounded-lg border px-3 transition ${
          isActive
            ? 'border-amber-400/70 bg-amber-500/10'
            : 'border-slate-800 bg-slate-900/70'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`h-3 w-3 shrink-0 rounded-full border ${
              color === 'w' ? 'border-slate-400 bg-slate-100' : 'border-slate-400 bg-slate-800'
            }`}
          />
          <span className="truncate text-sm font-bold text-white">
            {color === 'w' ? t.white : t.black}
          </span>
          {isActive && inCheck && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded bg-rose-500/20 px-1.5 py-0.5 text-[11px] font-bold text-rose-300">
              <AlertTriangle className="h-3 w-3" />
              {t.inCheck}
            </span>
          )}
          {isActive && opponentInvisibleCount > 0 && (
            <span
              className="inline-flex shrink-0 items-center gap-1 rounded bg-violet-500/20 px-1.5 py-0.5 text-[11px] font-semibold text-violet-200"
              title={t.invisibleAlert}
            >
              <EyeOff className="h-3 w-3" />
              <span className="hidden sm:inline">{t.stealthActiveLabel}</span>
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2 font-mono">
          {isActive && (
            <span
              className={`rounded px-1.5 py-0.5 text-xs font-bold ${
                lowShot ? 'bg-rose-600/30 text-rose-200' : 'bg-slate-800 text-slate-300'
              }`}
              title={t.moveClock}
            >
              {Math.ceil(moveClockMs / 1000)}s
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-sm font-bold ${
              lowTime
                ? 'bg-rose-600/30 text-rose-200'
                : isActive
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            {formatClock(clocksMs[color])}
          </span>
        </div>
      </div>
    );
  };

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
          opponentInvisibleCount={opponentInvisibleCount}
          onOpenCompare={() => setSkillsModalOpen(true)}
        />
      }
      topBar={renderPlayerBar(topColor)}
      board={<ChessBoard fitParent />}
      bottomBar={renderPlayerBar(bottomColor)}
      rightPanel={
        <>
          {result && (
            <div className="shrink-0 rounded-xl border border-amber-400/60 bg-gradient-to-br from-amber-500/20 to-slate-900 p-3.5 shadow-xl">
              <div className="flex items-center gap-2 text-amber-300">
                <Trophy className="h-5 w-5 shrink-0" />
                <h2 className="text-base font-extrabold leading-tight">
                  {result.winner === 'draw'
                    ? t.resultDraw
                    : `${result.winner === 'w' ? t.white : t.black} — ${t.resultWin}`}
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-300">{reasonLabel(result.reason)}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => startLocalGame(loadouts.w, loadouts.b)}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t.playAgain}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/loadout')}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                >
                  {t.backToLoadout}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300 hover:text-white"
                >
                  <Home className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="shrink-0 rounded-xl border border-slate-800 bg-slate-900/75 p-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSkillsModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 lg:hidden"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {t.viewSkillsBtn}
              </button>
              <button
                type="button"
                onClick={toggleFlip}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-400"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {t.flipBoard}
              </button>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/60 px-2 py-1.5 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={autoFlip}
                  onChange={toggleAutoFlip}
                  className="accent-amber-400"
                />
                {t.autoFlip}
              </label>
            </div>
            {!result && (
              <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={agreeDraw}
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-xs font-semibold text-slate-200 hover:border-sky-400"
                >
                  <Handshake className="h-3.5 w-3.5" />
                  {t.draw}
                </button>
                <button
                  type="button"
                  onClick={() => resign(state.turn)}
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-rose-500/40 bg-rose-950/40 px-2 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-900/50"
                >
                  <Flag className="h-3.5 w-3.5" />
                  {t.resign}
                </button>
              </div>
            )}
          </div>

          {/* Move History (scrolls internally only) */}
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
          <GameModals />
          <MatchSkillsModal
            open={skillsModalOpen}
            onClose={() => setSkillsModalOpen(false)}
            state={state}
            opponentInvisibleCount={opponentInvisibleCount}
          />
        </>
      }
    />
  );
}
