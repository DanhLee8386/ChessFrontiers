import { Color } from '@skillchess/engine';
import { ClocksSnapshotDto, TimeControlDto } from '@skillchess/protocol';

export type TimeoutCallback = (loser: Color, reason: 'timeout' | 'move_timeout') => void;

export class GameClock {
  private remainingMs: Record<Color, number>;
  private readonly incrementMs: number;
  private readonly moveLimitMs: number;
  private activeTurn: Color | null = null;
  private lastTurnStartedAt = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private readonly onTimeout: TimeoutCallback;

  constructor(tc: TimeControlDto, onTimeout: TimeoutCallback) {
    this.remainingMs = { w: tc.initialMs, b: tc.initialMs };
    this.incrementMs = tc.incrementMs;
    this.moveLimitMs = tc.moveLimitMs;
    this.onTimeout = onTimeout;
  }

  start(turn: Color): void {
    this.activeTurn = turn;
    this.lastTurnStartedAt = Date.now();
    this.scheduleTimer();
  }

  /**
   * Deducts elapsed time for the player who just moved, applies increment,
   * and switches the clock to the next player.
   * Returns false if the player had already timed out.
   */
  commitMove(mover: Color, nextTurn: Color): { ok: true } | { ok: false; reason: 'timeout' | 'move_timeout' } {
    if (this.activeTurn !== mover) {
      return { ok: true };
    }
    const now = Date.now();
    const elapsed = Math.max(0, now - this.lastTurnStartedAt);
    this.clearTimer();

    if (elapsed >= this.moveLimitMs) {
      this.remainingMs[mover] = Math.max(0, this.remainingMs[mover] - elapsed);
      this.activeTurn = null;
      return { ok: false, reason: 'move_timeout' };
    }

    const afterDeduct = this.remainingMs[mover] - elapsed;
    if (afterDeduct <= 0) {
      this.remainingMs[mover] = 0;
      this.activeTurn = null;
      return { ok: false, reason: 'timeout' };
    }

    this.remainingMs[mover] = afterDeduct + this.incrementMs;
    this.activeTurn = nextTurn;
    this.lastTurnStartedAt = now;
    this.scheduleTimer();
    return { ok: true };
  }

  stop(): void {
    if (this.activeTurn !== null) {
      const elapsed = Math.max(0, Date.now() - this.lastTurnStartedAt);
      this.remainingMs[this.activeTurn] = Math.max(0, this.remainingMs[this.activeTurn] - elapsed);
      this.activeTurn = null;
    }
    this.clearTimer();
  }

  snapshot(): ClocksSnapshotDto {
    const now = Date.now();
    let w = this.remainingMs.w;
    let b = this.remainingMs.b;
    let moveRemainingMs = this.moveLimitMs;

    if (this.activeTurn !== null) {
      const elapsed = Math.max(0, now - this.lastTurnStartedAt);
      if (this.activeTurn === 'w') {
        w = Math.max(0, w - elapsed);
      } else {
        b = Math.max(0, b - elapsed);
      }
      moveRemainingMs = Math.max(0, this.moveLimitMs - elapsed);
    }

    return {
      w: Math.round(w),
      b: Math.round(b),
      moveRemainingMs: Math.round(moveRemainingMs),
      serverNow: now,
    };
  }

  private scheduleTimer(): void {
    this.clearTimer();
    if (this.activeTurn === null) return;
    const turn = this.activeTurn;
    const mainLeft = this.remainingMs[turn];
    const limitLeft = this.moveLimitMs;
    const delay = Math.max(10, Math.min(mainLeft, limitLeft));
    const reason: 'timeout' | 'move_timeout' = mainLeft <= limitLeft ? 'timeout' : 'move_timeout';

    this.timer = setTimeout(() => {
      this.activeTurn = null;
      if (reason === 'timeout') {
        this.remainingMs[turn] = 0;
      } else {
        this.remainingMs[turn] = Math.max(0, this.remainingMs[turn] - this.moveLimitMs);
      }
      this.onTimeout(turn, reason);
    }, delay);
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
