import { Loadout } from '@skillchess/engine';
import { TimeControlDto } from '@skillchess/protocol';

export interface QueueEntry {
  playerId: string;
  socketId: string;
  displayName: string;
  rating: number;
  loadout: Loadout;
  timeControl: TimeControlDto;
  queuedAt: number;
}

export type MatchPairCallback = (a: QueueEntry, b: QueueEntry) => void;

export class Matchmaker {
  private readonly queue: QueueEntry[] = [];
  private readonly onMatch: MatchPairCallback;
  private interval: ReturnType<typeof setInterval> | null = null;

  constructor(onMatch: MatchPairCallback) {
    this.onMatch = onMatch;
    this.interval = setInterval(() => this.tryMatchAll(), 2000);
  }

  enqueue(entry: QueueEntry): { queuedAt: number; queueSize: number } {
    this.remove(entry.playerId);
    this.queue.push(entry);
    const queuedAt = entry.queuedAt;
    this.tryMatchAll();
    return { queuedAt, queueSize: this.queue.length };
  }

  remove(playerId: string): boolean {
    const idx = this.queue.findIndex((e) => e.playerId === playerId);
    if (idx === -1) return false;
    this.queue.splice(idx, 1);
    return true;
  }

  size(): number {
    return this.queue.length;
  }

  private maxDiffFor(entry: QueueEntry, now: number): number {
    const waitSec = Math.max(0, (now - entry.queuedAt) / 1000);
    // Start at ±150 Elo, expand by +50 every 5s up to ±1000
    return Math.min(1000, 150 + Math.floor(waitSec / 5) * 50);
  }

  private compatible(a: QueueEntry, b: QueueEntry, now: number): boolean {
    if (a.timeControl.initialMs !== b.timeControl.initialMs) return false;
    if (a.timeControl.incrementMs !== b.timeControl.incrementMs) return false;
    const diff = Math.abs(a.rating - b.rating);
    const allowed = Math.max(this.maxDiffFor(a, now), this.maxDiffFor(b, now));
    return diff <= allowed;
  }

  tryMatchAll(): void {
    const now = Date.now();
    let i = 0;
    while (i < this.queue.length) {
      let matched = false;
      for (let j = i + 1; j < this.queue.length; j++) {
        if (this.compatible(this.queue[i], this.queue[j], now)) {
          const b = this.queue.splice(j, 1)[0];
          const a = this.queue.splice(i, 1)[0];
          this.onMatch(a, b);
          matched = true;
          break;
        }
      }
      if (!matched) i++;
    }
  }

  stop(): void {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
    this.queue.length = 0;
  }
}
