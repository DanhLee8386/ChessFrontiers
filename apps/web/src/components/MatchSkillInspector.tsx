import { useState } from 'react';
import {
  Color,
  GameState,
  isInCheck,
  isKingAwakened,
  PieceType,
  SKILL_BALANCE,
} from '@skillchess/engine';
import { getSkillMetadata } from '@skillchess/skill-data';
import { Columns2, EyeOff, Sparkles, X } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations.js';
import { useSessionStore } from '../stores/sessionStore.js';
import { PieceSvg } from './PieceSvg.js';

const PIECE_ORDER: PieceType[] = ['K', 'Q', 'R', 'B', 'N', 'P'];
const AWAKEN_TYPES: PieceType[] = ['P', 'R', 'N', 'B', 'Q'];

export interface MatchSkillInspectorProps {
  state: GameState;
  /** Optional perspective color (for Online/AI modes where tabs read Yours / Opponent). */
  viewerColor?: Color;
  /** Count of opponent invisible knights (safe to display without leaking squares). */
  opponentInvisibleCount?: number;
  labels?: Partial<Record<Color, string>>;
  onOpenCompare?: () => void;
}

function getCustomCount(state: GameState, color: Color): number {
  return PIECE_ORDER.filter((pt) => {
    const meta = getSkillMetadata(state.loadouts[color][pt]);
    return meta && !meta.isDefault;
  }).length;
}

function getBishopCooldown(state: GameState, color: Color): number {
  let maxCd = 0;
  for (const p of state.board) {
    if (p && p.color === color && p.type === 'B' && p.cooldown && p.cooldown > maxCd) {
      maxCd = p.cooldown;
    }
  }
  return maxCd;
}

function hasOwnInvisibleKnight(state: GameState, color: Color): boolean {
  return state.board.some((p) => p && p.color === color && p.type === 'N' && p.invisible);
}

function SkillRow({
  state,
  color,
  pieceType,
  viewerColor,
  opponentInvisibleCount = 0,
  alwaysExpanded = false,
}: {
  state: GameState;
  color: Color;
  pieceType: PieceType;
  viewerColor?: Color;
  opponentInvisibleCount?: number;
  alwaysExpanded?: boolean;
}) {
  const { lang } = useSessionStore();
  const t = TRANSLATIONS[lang];
  const skillId = state.loadouts[color][pieceType];
  const meta = getSkillMetadata(skillId);
  const [expandedDefault, setExpandedDefault] = useState(false);

  if (!meta) return null;

  const isOpponent = viewerColor !== undefined && color !== viewerColor;
  const usedOnce = state.usedOnceSkills[color].includes(skillId);
  const inCheck = isInCheck(state, color);
  const awakened = skillId === 'king_awakening' && isKingAwakened(state, color);
  const lockedQueen =
    skillId === 'queen_aura' && state.fullmove <= SKILL_BALANCE.QUEEN_AURA_LOCK_TURNS;
  const turnsLeft = Math.max(0, SKILL_BALANCE.QUEEN_AURA_LOCK_TURNS - state.fullmove + 1);
  const bishopCd = skillId === 'bishop_switch' ? getBishopCooldown(state, color) : 0;
  const stealthCount =
    skillId === 'knight_assassin'
      ? isOpponent
        ? opponentInvisibleCount
        : hasOwnInvisibleKnight(state, color)
          ? 1
          : 0
      : 0;

  const showDetails = alwaysExpanded || !meta.isDefault || expandedDefault;

  return (
    <div
      className={`rounded-lg border transition ${
        meta.isDefault
          ? 'border-slate-800/90 bg-slate-950/50'
          : 'border-amber-500/30 bg-amber-500/[0.06]'
      }`}
    >
      <button
        type="button"
        onClick={() => meta.isDefault && setExpandedDefault((v) => !v)}
        className={`flex w-full items-center gap-2 px-2.5 py-1.5 text-left ${
          meta.isDefault ? 'cursor-pointer hover:bg-slate-900/60' : 'cursor-default'
        }`}
      >
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-700/70 bg-slate-900">
          <PieceSvg type={pieceType} color={color} className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1">
            <span
              className={`truncate text-xs font-bold ${
                meta.isDefault ? 'text-slate-300' : 'text-amber-100'
              }`}
            >
              {meta.name[lang]}
            </span>
            <span
              className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide ${
                meta.isDefault
                  ? 'bg-slate-800 text-slate-400'
                  : 'bg-amber-500/20 text-amber-300'
              }`}
            >
              {t.pieceNames[pieceType]}
            </span>
          </div>

          {/* Live status chips */}
          <div className="mt-0.5 flex flex-wrap gap-1">
            {(skillId === 'pawn_crown' || skillId === 'bishop_slip') && (
              <span
                className={`rounded px-1.5 py-px text-[10px] font-semibold ${
                  usedOnce
                    ? 'bg-rose-500/20 text-rose-300'
                    : skillId === 'pawn_crown' && inCheck
                      ? 'bg-amber-400/25 text-amber-200 animate-pulse'
                      : 'bg-emerald-500/15 text-emerald-300'
                }`}
              >
                {usedOnce
                  ? t.usedOnce
                  : skillId === 'pawn_crown' && inCheck
                    ? t.canActivateLabel
                    : t.readyLabel}
              </span>
            )}
            {skillId === 'bishop_switch' && bishopCd > 0 && (
              <span className="rounded bg-amber-500/20 px-1.5 py-px text-[10px] font-semibold text-amber-200">
                {t.cooldownLabel}: {bishopCd}
              </span>
            )}
            {skillId === 'knight_assassin' && stealthCount > 0 && (
              <span className="inline-flex items-center gap-0.5 rounded bg-violet-500/25 px-1.5 py-px text-[10px] font-semibold text-violet-200">
                <EyeOff className="h-2.5 w-2.5" />
                {t.stealthActiveLabel}
              </span>
            )}
            {lockedQueen && (
              <span className="rounded bg-amber-500/20 px-1.5 py-px text-[10px] font-semibold text-amber-200">
                {t.lockedTurnsLeft}: {turnsLeft} {t.turnsShort}
              </span>
            )}
            {skillId === 'king_domain' && (
              <span className="rounded bg-sky-500/15 px-1.5 py-px text-[10px] font-semibold text-sky-300">
                {t.domainRangeLabel}
              </span>
            )}
            {skillId === 'king_awakening' && awakened && (
              <span
                className={`rounded px-1.5 py-px text-[10px] font-semibold ${
                  inCheck
                    ? 'bg-rose-500/25 text-rose-200'
                    : 'bg-emerald-500/20 text-emerald-300'
                }`}
              >
                {inCheck ? t.awakenedDisabledCheck : t.awakenedLabel}
              </span>
            )}
          </div>
        </div>
      </button>

      {showDetails && (
        <div className="border-t border-slate-800/70 px-2.5 pb-2 pt-1.5 text-[11px] leading-snug">
          <p className="text-slate-300">{meta.summary[lang]}</p>
          {!meta.isDefault && (
            <p className="mt-1 rounded bg-rose-950/35 px-1.5 py-1 text-[10.5px] text-rose-200/90">
              <span className="font-semibold text-rose-300">{t.tradeoff}: </span>
              {meta.tradeoff[lang]}
            </p>
          )}
          {skillId === 'king_awakening' && !awakened && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1">
              <span className="text-[10px] text-slate-400">{t.awakeningNeed}</span>
              {AWAKEN_TYPES.map((pt) => {
                const isLost = state.lostPieces[color].includes(pt);
                return (
                  <span
                    key={pt}
                    className={`rounded px-1.5 py-px text-[10px] font-semibold ${
                      isLost
                        ? 'bg-emerald-500/20 text-emerald-300 line-through'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {t.pieceNames[pt]}
                  </span>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Left desktop sidebar panel showing live skills for either side with tabs.
 */
export function MatchSkillPanel({
  state,
  viewerColor,
  opponentInvisibleCount = 0,
  labels,
  onOpenCompare,
}: MatchSkillInspectorProps) {
  const { lang } = useSessionStore();
  const t = TRANSLATIONS[lang];

  const firstTab: Color = viewerColor ? (viewerColor === 'w' ? 'b' : 'w') : 'w';
  const secondTab: Color = firstTab === 'w' ? 'b' : 'w';
  const [activeTab, setActiveTab] = useState<Color>(firstTab);

  const tabLabel = (color: Color) => {
    if (labels?.[color]) return labels[color]!;
    if (viewerColor) {
      return color === viewerColor ? t.yourSkillsLabel : t.opponentSkillsLabel;
    }
    return color === 'w' ? t.whiteShort : t.blackShort;
  };

  return (
    <div className="flex h-full min-h-0 flex-col rounded-xl border border-slate-800 bg-slate-900/80">
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-slate-800 px-3 py-2">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
          <Sparkles className="h-3.5 w-3.5" />
          {t.matchSkillsTitle}
        </div>
        {onOpenCompare && (
          <button
            type="button"
            onClick={onOpenCompare}
            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-[10px] font-semibold text-slate-200 hover:border-amber-400 hover:text-amber-200"
          >
            <Columns2 className="h-3 w-3" />
            {t.compareBothBtn}
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="grid shrink-0 grid-cols-2 gap-1 border-b border-slate-800 p-1.5">
        {[firstTab, secondTab].map((c) => {
          const active = activeTab === c;
          const customCount = getCustomCount(state, c);
          return (
            <button
              key={c}
              type="button"
              onClick={() => setActiveTab(c)}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-bold transition ${
                active
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-950/60 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <span
                className={`h-2.5 w-2.5 shrink-0 rounded-full border ${
                  c === 'w'
                    ? 'border-slate-500 bg-slate-100'
                    : 'border-slate-400 bg-slate-800'
                }`}
              />
              <span className="truncate">{tabLabel(c)}</span>
              {customCount > 0 && (
                <span
                  className={`rounded-full px-1.5 text-[10px] ${
                    active ? 'bg-slate-950/20 text-slate-950' : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {customCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Scrollable Skills List */}
      <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-2">
        {PIECE_ORDER.map((pt) => (
          <SkillRow
            key={`${activeTab}-${pt}`}
            state={state}
            color={activeTab}
            pieceType={pt}
            viewerColor={viewerColor}
            opponentInvisibleCount={opponentInvisibleCount}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * Full-screen/centered modal comparing all skills of BOTH players side-by-side.
 * Also serves as the primary skill viewer on mobile screens.
 */
export function MatchSkillsModal({
  open,
  onClose,
  state,
  viewerColor,
  opponentInvisibleCount = 0,
  labels,
}: MatchSkillInspectorProps & { open: boolean; onClose: () => void }) {
  const { lang } = useSessionStore();
  const t = TRANSLATIONS[lang];

  if (!open) return null;

  const sideTitle = (color: Color) => {
    const colorName = color === 'w' ? t.white : t.black;
    if (labels?.[color]) return `${labels[color]} (${colorName})`;
    if (viewerColor) {
      return `${color === viewerColor ? t.yourSkillsLabel : t.opponentSkillsLabel} (${colorName})`;
    }
    return colorName;
  };

  const leftColor: Color = viewerColor ?? 'w';
  const rightColor: Color = leftColor === 'w' ? 'b' : 'w';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-sm sm:p-5"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-800 px-4 py-3">
          <div className="flex items-center gap-2 text-amber-300">
            <Sparkles className="h-5 w-5" />
            <h2 className="text-base font-extrabold">{t.matchSkillsTitle}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-200 hover:border-amber-400"
          >
            <X className="h-3.5 w-3.5" />
            {t.closeBtn}
          </button>
        </div>

        <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto p-4 md:grid-cols-2">
          {[leftColor, rightColor].map((c) => (
            <div key={c} className="space-y-2">
              <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
                <span
                  className={`h-3.5 w-3.5 rounded-full border ${
                    c === 'w'
                      ? 'border-slate-400 bg-slate-100'
                      : 'border-slate-400 bg-slate-800'
                  }`}
                />
                <h3 className="text-sm font-bold text-white">{sideTitle(c)}</h3>
              </div>
              <div className="space-y-1.5">
                {PIECE_ORDER.map((pt) => (
                  <SkillRow
                    key={`modal-${c}-${pt}`}
                    state={state}
                    color={c}
                    pieceType={pt}
                    viewerColor={viewerColor}
                    opponentInvisibleCount={opponentInvisibleCount}
                    alwaysExpanded
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
