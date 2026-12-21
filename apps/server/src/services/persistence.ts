import crypto from 'node:crypto';
import { desc, eq, or } from 'drizzle-orm';
import { Color, Loadout, RULESET_VERSION } from '@skillchess/engine';
import { GameOverReason, MoveDto, TimeControlDto } from '@skillchess/protocol';
import { DrizzleDb } from '../db/client.js';
import { gameMoves, games, loadoutPresets, users } from '../db/schema.js';

export interface UserRecord {
  id: string;
  displayName: string;
  isGuest: boolean;
  rating: number;
  tokenHash: string;
  createdAt: Date;
}

export interface PresetRecord {
  id: string;
  userId: string;
  name: string;
  loadout: Loadout;
  isDefault: boolean;
  rulesetVersion: string;
  createdAt: Date;
}

export interface PersistedMoveRecord {
  gameId: string;
  ply: number;
  move: MoveDto;
  notation: string;
  clockMsAfter: number;
}

export interface PersistedGameRecord {
  id: string;
  whiteId: string;
  blackId: string;
  whiteName?: string;
  blackName?: string;
  loadoutWhite: Loadout;
  loadoutBlack: Loadout;
  rulesetVersion: string;
  timeControl: string;
  status: 'playing' | 'finished' | 'aborted';
  result: '1-0' | '0-1' | '1/2-1/2' | null;
  termination: GameOverReason | null;
  startedAt: Date;
  endedAt: Date | null;
  moves?: PersistedMoveRecord[];
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function formatTimeControl(tc: TimeControlDto): string {
  return `${Math.round(tc.initialMs / 60_000)}+${Math.round(tc.incrementMs / 1000)}`;
}

export class PersistenceService {
  private readonly db: DrizzleDb | null;

  // In-memory fallback stores (used when DATABASE_URL is unset, e.g., tests & zero-DB local dev)
  private readonly memUsersById = new Map<string, UserRecord>();
  private readonly memUsersByTokenHash = new Map<string, UserRecord>();
  private readonly memPresets = new Map<string, PresetRecord>();
  private readonly memGames = new Map<string, PersistedGameRecord>();
  private readonly memMoves = new Map<string, PersistedMoveRecord[]>();

  constructor(db: DrizzleDb | null = null) {
    this.db = db;
  }

  async createGuestUser(displayName?: string): Promise<{ user: UserRecord; token: string }> {
    const id = crypto.randomUUID();
    const token = crypto.randomBytes(24).toString('hex');
    const tokenHash = hashToken(token);
    const name = displayName?.trim() || `Guest-${id.slice(0, 4).toUpperCase()}`;
    const user: UserRecord = {
      id,
      displayName: name,
      isGuest: true,
      rating: 1200,
      tokenHash,
      createdAt: new Date(),
    };

    if (this.db) {
      await this.db.insert(users).values({
        id: user.id,
        displayName: user.displayName,
        isGuest: true,
        tokenHash: user.tokenHash,
        rating: user.rating,
      });
    } else {
      this.memUsersById.set(user.id, user);
      this.memUsersByTokenHash.set(tokenHash, user);
    }

    return { user, token };
  }

  async getUserByToken(token: string): Promise<UserRecord | null> {
    const tokenHash = hashToken(token);
    if (this.db) {
      const rows = await this.db.select().from(users).where(eq(users.tokenHash, tokenHash)).limit(1);
      if (rows.length === 0) return null;
      const r = rows[0];
      return {
        id: r.id,
        displayName: r.displayName,
        isGuest: r.isGuest,
        rating: r.rating,
        tokenHash: r.tokenHash ?? tokenHash,
        createdAt: r.createdAt,
      };
    }
    return this.memUsersByTokenHash.get(tokenHash) ?? null;
  }

  async getUserById(id: string): Promise<UserRecord | null> {
    if (this.db) {
      const rows = await this.db.select().from(users).where(eq(users.id, id)).limit(1);
      if (rows.length === 0) return null;
      const r = rows[0];
      return {
        id: r.id,
        displayName: r.displayName,
        isGuest: r.isGuest,
        rating: r.rating,
        tokenHash: r.tokenHash ?? '',
        createdAt: r.createdAt,
      };
    }
    return this.memUsersById.get(id) ?? null;
  }

  async updateUserRating(userId: string, newRating: number): Promise<void> {
    if (this.db) {
      await this.db.update(users).set({ rating: newRating }).where(eq(users.id, userId));
    } else {
      const u = this.memUsersById.get(userId);
      if (u) u.rating = newRating;
    }
  }

  async listPresets(userId: string): Promise<PresetRecord[]> {
    if (this.db) {
      const rows = await this.db
        .select()
        .from(loadoutPresets)
        .where(eq(loadoutPresets.userId, userId))
        .orderBy(desc(loadoutPresets.createdAt));
      return rows.map((r) => ({
        id: r.id,
        userId: r.userId,
        name: r.name,
        loadout: r.loadout as Loadout,
        isDefault: r.isDefault,
        rulesetVersion: r.rulesetVersion,
        createdAt: r.createdAt,
      }));
    }
    return [...this.memPresets.values()].filter((p) => p.userId === userId);
  }

  async createPreset(userId: string, name: string, loadout: Loadout): Promise<PresetRecord> {
    const record: PresetRecord = {
      id: crypto.randomUUID(),
      userId,
      name: name.trim(),
      loadout,
      isDefault: false,
      rulesetVersion: RULESET_VERSION,
      createdAt: new Date(),
    };
    if (this.db) {
      await this.db.insert(loadoutPresets).values({
        id: record.id,
        userId: record.userId,
        name: record.name,
        loadout: record.loadout,
        isDefault: false,
        rulesetVersion: record.rulesetVersion,
      });
    } else {
      this.memPresets.set(record.id, record);
    }
    return record;
  }

  async deletePreset(userId: string, presetId: string): Promise<boolean> {
    if (this.db) {
      const existing = await this.db
        .select()
        .from(loadoutPresets)
        .where(eq(loadoutPresets.id, presetId))
        .limit(1);
      if (existing.length === 0 || existing[0].userId !== userId) return false;
      await this.db.delete(loadoutPresets).where(eq(loadoutPresets.id, presetId));
      return true;
    }
    const p = this.memPresets.get(presetId);
    if (!p || p.userId !== userId) return false;
    this.memPresets.delete(presetId);
    return true;
  }

  async recordGameStart(params: {
    gameId: string;
    whiteId: string;
    blackId: string;
    whiteName: string;
    blackName: string;
    loadoutWhite: Loadout;
    loadoutBlack: Loadout;
    timeControl: TimeControlDto;
  }): Promise<void> {
    const tcStr = formatTimeControl(params.timeControl);
    if (this.db) {
      await this.db.insert(games).values({
        id: params.gameId,
        whiteId: params.whiteId,
        blackId: params.blackId,
        loadoutWhite: params.loadoutWhite,
        loadoutBlack: params.loadoutBlack,
        rulesetVersion: RULESET_VERSION,
        timeControl: tcStr,
        status: 'playing',
      });
    } else {
      this.memGames.set(params.gameId, {
        id: params.gameId,
        whiteId: params.whiteId,
        blackId: params.blackId,
        whiteName: params.whiteName,
        blackName: params.blackName,
        loadoutWhite: params.loadoutWhite,
        loadoutBlack: params.loadoutBlack,
        rulesetVersion: RULESET_VERSION,
        timeControl: tcStr,
        status: 'playing',
        result: null,
        termination: null,
        startedAt: new Date(),
        endedAt: null,
      });
      this.memMoves.set(params.gameId, []);
    }
  }

  async recordMove(entry: PersistedMoveRecord): Promise<void> {
    if (this.db) {
      await this.db.insert(gameMoves).values({
        gameId: entry.gameId,
        ply: entry.ply,
        move: entry.move,
        notation: entry.notation,
        clockMsAfter: entry.clockMsAfter,
      });
    } else {
      const list = this.memMoves.get(entry.gameId) ?? [];
      list.push(entry);
      this.memMoves.set(entry.gameId, list);
    }
  }

  async recordGameFinish(
    gameId: string,
    winner: Color | 'draw',
    termination: GameOverReason,
  ): Promise<void> {
    const resultStr = winner === 'w' ? '1-0' : winner === 'b' ? '0-1' : '1/2-1/2';
    const endedAt = new Date();
    if (this.db) {
      await this.db
        .update(games)
        .set({
          status: 'finished',
          result: resultStr,
          termination,
          endedAt,
        })
        .where(eq(games.id, gameId));
    } else {
      const g = this.memGames.get(gameId);
      if (g) {
        g.status = 'finished';
        g.result = resultStr;
        g.termination = termination;
        g.endedAt = endedAt;
      }
    }
  }

  async getGameById(gameId: string): Promise<PersistedGameRecord | null> {
    if (this.db) {
      const rows = await this.db.select().from(games).where(eq(games.id, gameId)).limit(1);
      if (rows.length === 0) return null;
      const g = rows[0];
      const mRows = await this.db
        .select()
        .from(gameMoves)
        .where(eq(gameMoves.gameId, gameId))
        .orderBy(gameMoves.ply);
      return {
        id: g.id,
        whiteId: g.whiteId,
        blackId: g.blackId,
        loadoutWhite: g.loadoutWhite as Loadout,
        loadoutBlack: g.loadoutBlack as Loadout,
        rulesetVersion: g.rulesetVersion,
        timeControl: g.timeControl,
        status: g.status as PersistedGameRecord['status'],
        result: g.result as PersistedGameRecord['result'],
        termination: g.termination as GameOverReason | null,
        startedAt: g.startedAt,
        endedAt: g.endedAt,
        moves: mRows.map((m) => ({
          gameId: m.gameId,
          ply: m.ply,
          move: m.move as MoveDto,
          notation: m.notation,
          clockMsAfter: m.clockMsAfter,
        })),
      };
    }

    const g = this.memGames.get(gameId);
    if (!g) return null;
    return {
      ...g,
      moves: (this.memMoves.get(gameId) ?? []).slice(),
    };
  }

  async listUserGames(userId: string, limit = 20): Promise<PersistedGameRecord[]> {
    if (this.db) {
      const rows = await this.db
        .select()
        .from(games)
        .where(or(eq(games.whiteId, userId), eq(games.blackId, userId)))
        .orderBy(desc(games.startedAt))
        .limit(limit);
      return rows.map((g) => ({
        id: g.id,
        whiteId: g.whiteId,
        blackId: g.blackId,
        loadoutWhite: g.loadoutWhite as Loadout,
        loadoutBlack: g.loadoutBlack as Loadout,
        rulesetVersion: g.rulesetVersion,
        timeControl: g.timeControl,
        status: g.status as PersistedGameRecord['status'],
        result: g.result as PersistedGameRecord['result'],
        termination: g.termination as GameOverReason | null,
        startedAt: g.startedAt,
        endedAt: g.endedAt,
      }));
    }

    return [...this.memGames.values()]
      .filter((g) => g.whiteId === userId || g.blackId === userId)
      .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())
      .slice(0, limit);
  }
}
