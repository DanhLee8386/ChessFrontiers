import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Color,
  isInCheck,
  isKingAwakened,
  PieceType,
  sanitizeStateForPlayer,
  SKILL_BALANCE,
} from '@skillchess/engine';
import { getSkillMetadata } from '@skillchess/skill-data';
import {
  AlertTriangle,
  Clock,
  EyeOff,
  Flag,
  Handshake,
  Home,
  RefreshCw,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import { ChessBoard } from '../components/ChessBoard.js';
import { GameModals } from '../components/GameModals.js';
import { PieceSvg } from '../components/PieceSvg.js';
import { TRANSLATIONS } from '../i18n/translations.js';
import { TerminationReason, useGameStore } from '../stores/gameStore.js';
import { useLoadoutStore } from '../stores/loadoutStore.js';
import { useSessionStore } from '../stores/sessionStore.js';

const PIECE_ORDER: PieceType[] = ['K', 'Q', 'R', 'B', 'N', 'P'];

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
        className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 transition ${
          isActive
            ? 'border-amber-400/70 bg-amber-500/10'
            : 'border-slate-800 bg-slate-900/70'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <span
            className={`h-3.5 w-3.5 rounded-full border ${
              color === 'w' ? 'bg-slate-100 border-slate-400' : 'bg-slate-800 border-slate-400'
            }`}
          />
          <span className="text-sm font-bold text-white">
            {color === 'w' ? t.white : t.black}
          </span>
          {isActive && inCheck && (
            <span className="inline-flex items-center gap-1 rounded bg-rose-500/20 px-2 py-0.5 text-xs font-bold text-rose-300">
              <AlertTriangle className="h-3 w-3" />
              {t.inCheck}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 font-mono">
          {isActive && (
            <span
              className={`rounded-md px-2 py-0.5 text-xs font-bold ${
                lowShot ? 'bg-rose-600/30 text-rose-200' : 'bg-slate-800 text-slate-300'
              }`}
              title={t.moveClock}
            >
              {Math.ceil(moveClockMs / 1000)}s
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-base font-bold ${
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

  const renderSkillHud = (color: Color) => (
    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
      <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
        {color === 'w' ? t.white : t.black}
      </h3>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-2">
        {PIECE_ORDER.map((pt) => {
          const skillId = state.loadouts[color][pt];
          const meta = getSkillMetadata(skillId);
          if (!meta) return null;
          const usedOnce = state.usedOnceSkills[color].includes(skillId);
          const awakened = skillId === 'king_awakening' && isKingAwakened(state, color);
          const lockedQueen =
            skillId === 'queen_aura' && state.fullmove <= SKILL_BALANCE.QUEEN_AURA_LOCK_TURNS;

          return (
            <div
              key={pt}
              title={`${meta.name[lang]}: ${meta.summary[lang]}`}
              className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs ${
                meta.isDefault
                  ? 'border-slate-800 bg-slate-950/50 text-slate-400'
                  : 'border-amber-500/25 bg-amber-500/5 text-amber-100'
              }`}
            >
              <PieceSvg type={pt} color={color} className="h-4 w-4 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{meta.name[lang]}</div>
                {usedOnce && <div className="text-[10px] text-rose-300">{t.usedOnce}</div>}
                {awakened && <div className="text-[10px] text-emerald-300">{t.awakenedLabel}</div>}
                {lockedQueen && <div className="text-[10px] text-amber-300">{t.lockedTurns}</div>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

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
    <div className="mx-auto max-w-6xl px-3 py-4 sm:px-4">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,580px)_1fr]">
        {/* Left: Board + Clocks */}
        <div className="flex flex-col gap-2.5">
          {renderPlayerBar(topColor)}

          {opponentInvisibleCount > 0 && !result && (
            <div className="flex items-center gap-2 rounded-lg border border-violet-500/40 bg-violet-950/50 px-3 py-2 text-xs font-semibold text-violet-200">
              <EyeOff className="h-4 w-4 shrink-0 text-violet-300" />
              {t.invisibleAlert}
            </div>
          )}

          <ChessBoard />

          {renderPlayerBar(bottomColor)}
        </div>

        {/* Right: Result Banner, Controls, Skill HUD, Move History */}
        <div className="flex flex-col gap-4">
          {result && (
            <div className="rounded-2xl border border-amber-400/60 bg-gradient-to-br from-amber-500/20 to-slate-900 p-5 shadow-xl">
              <div className="flex items-center gap-2.5 text-amber-300">
                <Trophy className="h-6 w-6" />
                <h2 className="text-xl font-extrabold">
                  {result.winner === 'draw'
                    ? t.resultDraw
                    : `${result.winner === 'w' ? t.white : t.black} — ${t.resultWin}`}
                </h2>
              </div>
              <p className="mt-1 text-sm text-slate-300">{reasonLabel(result.reason)}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => startLocalGame(loadouts.w, loadouts.b)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t.playAgain}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/loadout')}
                  className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                >
                  {t.backToLoadout}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:text-white"
                >
                  <Home className="h-3.5 w-3.5" />
                  {t.backHome}
                </button>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
            <button
              type="button"
              onClick={toggleFlip}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-400"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {t.flipBoard}
            </button>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-1.5 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={autoFlip}
                onChange={toggleAutoFlip}
                className="accent-amber-400"
              />
              {t.autoFlip}
            </label>
            {!result && (
              <>
                <button
                  type="button"
                  onClick={agreeDraw}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-sky-400"
                >
                  <Handshake className="h-3.5 w-3.5" />
                  {t.draw}
                </button>
                <button
                  type="button"
                  onClick={() => resign(state.turn)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-950/40 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-900/50"
                >
                  <Flag className="h-3.5 w-3.5" />
                  {t.resign} ({state.turn === 'w' ? t.whiteShort : t.blackShort})
                </button>
              </>
            )}
          </div>

          {/* Skill HUD */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            {renderSkillHud('w')}
            {renderSkillHud('b')}
          </div>

          {/* Move History */}
          <div className="flex-1 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              {t.moveHistory}
            </h3>
            {movePairs.length === 0 ? (
              <p className="text-xs text-slate-500">{t.noMovesYet}</p>
            ) : (
              <div className="max-h-56 overflow-y-auto pr-1 font-mono text-xs">
                {movePairs.map((pair) => (
                  <div
                    key={pair.moveNum}
                    className="grid grid-cols-[2.2rem_1fr_1fr] items-center rounded px-1.5 py-0.5 odd:bg-slate-950/40"
                  >
                    <span className="text-slate-500">{pair.moveNum}.</span>
                    <span className="text-slate-100">{pair.w ?? ''}</span>
                    <span className="text-slate-300">{pair.b ?? ''}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <GameModals />
    </div>
  );
}
