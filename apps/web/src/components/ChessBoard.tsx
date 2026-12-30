import {
  findKing,
  GameState,
  isInCheck,
  Move,
  rcToSq,
  sanitizeStateForPlayer,
  SKILL_BALANCE,
  Sq,
  sqToAlgebraic,
  sqToRC,
} from '@skillchess/engine';
import { EyeOff } from 'lucide-react';
import { useGameStore } from '../stores/gameStore.js';
import { PieceSvg } from './PieceSvg.js';

export interface BoardOverrideProps {
  state: GameState;
  selectedSq: Sq | null;
  legalFromSelected: Move[];
  lastMove: { from: Sq; to: Sq } | null;
  flipped: boolean;
  onSelectSquare: (sq: Sq) => void;
  alreadySanitized?: boolean;
}

interface ChessBoardProps {
  override?: BoardOverrideProps;
  fitParent?: boolean;
}

export function ChessBoard({ override, fitParent = false }: ChessBoardProps) {
  const local = useGameStore();

  const state = override ? override.state : local.state;
  const selectedSq = override ? override.selectedSq : local.selectedSq;
  const legalFromSelected = override ? override.legalFromSelected : local.legalFromSelected;
  const lastMove = override ? override.lastMove : local.lastMove;
  const flipped = override ? override.flipped : local.flipped;
  const selectSquare = override ? override.onSelectSquare : local.selectSquare;

  if (!state) return null;

  const visibleState = override?.alreadySanitized
    ? state
    : sanitizeStateForPlayer(state, state.turn).state;

  const inCheckColor = isInCheck(state, state.turn) ? state.turn : null;
  const checkedKingSq = inCheckColor ? findKing(state, inCheckColor) : null;

  const domainKingSqs: number[] = [];
  if (state.loadouts.w.K === 'king_domain') {
    const sq = findKing(state, 'w');
    if (sq !== null) domainKingSqs.push(sq);
  }
  if (state.loadouts.b.K === 'king_domain') {
    const sq = findKing(state, 'b');
    if (sq !== null) domainKingSqs.push(sq);
  }

  const isInDomain = (sq: number): boolean => {
    const [r, f] = sqToRC(sq);
    return domainKingSqs.some((kSq) => {
      if (kSq === sq) return false;
      const [rk, fk] = sqToRC(kSq);
      return Math.max(Math.abs(r - rk), Math.abs(f - fk)) <= SKILL_BALANCE.KING_DOMAIN_RADIUS;
    });
  };

  const ranks = flipped ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
  const files = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  return (
    <div
      className={`relative aspect-square overflow-hidden rounded-xl border-2 border-slate-700/90 shadow-2xl ${
        fitParent ? 'h-full w-full' : 'w-full max-w-[580px]'
      }`}
    >
      <div className="grid h-full w-full grid-cols-8 grid-rows-8">
        {ranks.map((rank) =>
          files.map((file) => {
            const sq = rcToSq(rank, file);
            const isLight = (rank + file) % 2 === 1;
            const piece = visibleState.board[sq];
            const isSelected = selectedSq === sq;
            const isLast = lastMove && (lastMove.from === sq || lastMove.to === sq);
            const isCheckedKing = checkedKingSq === sq;
            const movesToSq = legalFromSelected.filter((m) => m.to === sq);
            const isLegalDest = movesToSq.length > 0;
            const isSpecialDest = movesToSq.some(
              (m) => m.kind === 'swap' || m.kind === 'crown',
            );
            const isCaptureDest = movesToSq.some(
              (m) =>
                m.kind === 'capture' ||
                m.kind === 'enPassant' ||
                (m.kind === 'promotion' && m.isCapture),
            );
            const inDomain = isInDomain(sq);

            const bgCls = isLight ? 'bg-[#e8dcc4]' : 'bg-[#7d6247]';

            return (
              <button
                key={sq}
                type="button"
                onClick={() => selectSquare(sq)}
                aria-label={sqToAlgebraic(sq)}
                className={`relative flex items-center justify-center focus:outline-none ${bgCls}`}
              >
                {inDomain && (
                  <span className="pointer-events-none absolute inset-0 bg-amber-400/15 ring-1 ring-inset ring-amber-400/20" />
                )}
                {isLast && (
                  <span className="pointer-events-none absolute inset-0 bg-amber-400/35" />
                )}
                {isSelected && (
                  <span className="pointer-events-none absolute inset-0 bg-sky-400/40 ring-2 ring-inset ring-sky-300" />
                )}
                {isCheckedKing && (
                  <span className="pointer-events-none absolute inset-0 bg-rose-600/55 ring-2 ring-inset ring-rose-300" />
                )}

                {piece && (
                  <div
                    className={`relative z-10 flex h-full w-full items-center justify-center transition-transform ${
                      piece.invisible ? 'opacity-55' : ''
                    }`}
                  >
                    <PieceSvg type={piece.type} color={piece.color} />
                    {piece.invisible && (
                      <span
                        className="absolute right-0.5 top-0.5 rounded-full bg-violet-600 p-0.5 text-white shadow"
                        title="Stealth"
                      >
                        <EyeOff className="h-2.5 w-2.5" />
                      </span>
                    )}
                    {piece.cooldown !== undefined && piece.cooldown > 0 && (
                      <span className="absolute bottom-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-slate-900/90 text-[10px] font-bold text-amber-300 ring-1 ring-amber-400/60">
                        {piece.cooldown}
                      </span>
                    )}
                  </div>
                )}

                {isLegalDest && isSpecialDest && (
                  <span className="pointer-events-none absolute inset-1 z-20 rounded-lg border-[3px] border-violet-400 bg-violet-500/20 shadow-[0_0_10px_rgba(167,139,250,0.8)]" />
                )}
                {isLegalDest && !isSpecialDest && isCaptureDest && (
                  <span className="pointer-events-none absolute inset-1 z-20 rounded-full border-[4px] border-rose-500/80" />
                )}
                {isLegalDest && !isSpecialDest && !isCaptureDest && (
                  <span className="pointer-events-none z-20 h-[26%] w-[26%] rounded-full bg-slate-900/45 ring-2 ring-white/40" />
                )}

                {file === (flipped ? 7 : 0) && (
                  <span
                    className={`pointer-events-none absolute left-1 top-0.5 text-[10px] font-bold ${
                      isLight ? 'text-[#7d6247]' : 'text-[#e8dcc4]'
                    }`}
                  >
                    {rank + 1}
                  </span>
                )}
                {rank === (flipped ? 7 : 0) && (
                  <span
                    className={`pointer-events-none absolute bottom-0.5 right-1 text-[10px] font-bold ${
                      isLight ? 'text-[#7d6247]' : 'text-[#e8dcc4]'
                    }`}
                  >
                    {String.fromCharCode(97 + file)}
                  </span>
                )}
              </button>
            );
          }),
        )}
      </div>
    </div>
  );
}
