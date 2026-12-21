import { KNIGHT_OFFSETS } from '../../board.js';
import { Move, SkillDef, Sq } from '../../types.js';
import { registerSkill } from '../registry.js';

const LEAP_3_1_OFFSETS: readonly [number, number][] = [
  [3, 1],
  [3, -1],
  [-3, 1],
  [-3, -1],
  [1, 3],
  [1, -3],
  [-1, 3],
  [-1, -3],
];

const ALL_LEAP_OFFSETS: readonly [number, number][] = [...KNIGHT_OFFSETS, ...LEAP_3_1_OFFSETS];

export const knightLeapSkill: SkillDef = {
  id: 'knight_leap',
  piece: 'N',
  isDefault: false,
  canCheck: false,

  generateMoves({ state, from, piece, helpers }) {
    const moves: Move[] = [];
    const [r0, f0] = helpers.sqToRC(from);
    for (const [dr, df] of ALL_LEAP_OFFSETS) {
      const r = r0 + dr;
      const f = f0 + df;
      if (!helpers.inBounds(r, f)) continue;
      const to = helpers.rcToSq(r, f);
      const target = helpers.at(state, to);
      if (target === null) {
        moves.push({ kind: 'normal', from, to });
      } else if (target.color !== piece.color && helpers.canPieceCapture(state, piece, target)) {
        moves.push({ kind: 'capture', from, to });
      }
    }
    return moves;
  },

  attacks({ from, helpers }) {
    const attacked: Sq[] = [];
    const [r0, f0] = helpers.sqToRC(from);
    for (const [dr, df] of ALL_LEAP_OFFSETS) {
      const r = r0 + dr;
      const f = f0 + df;
      if (helpers.inBounds(r, f)) {
        attacked.push(helpers.rcToSq(r, f));
      }
    }
    return attacked;
  },

  canCapture(_attacker, target) {
    // Since knight_leap cannot deliver check, it must never capture the King directly
    return target.type !== 'K';
  },
};

registerSkill(knightLeapSkill);
