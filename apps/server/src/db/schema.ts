import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey(),
    displayName: text('display_name').notNull(),
    isGuest: boolean('is_guest').notNull().default(true),
    email: text('email').unique(),
    googleId: text('google_id').unique(),
    tokenHash: text('token_hash').unique(),
    rating: integer('rating').notNull().default(1200),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('users_rating_idx').on(table.rating)],
);

export const loadoutPresets = pgTable('loadout_presets', {
  id: uuid('id').primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  loadout: jsonb('loadout').notNull(),
  isDefault: boolean('is_default').notNull().default(false),
  rulesetVersion: text('ruleset_version').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const games = pgTable(
  'games',
  {
    id: uuid('id').primaryKey(),
    whiteId: uuid('white_id')
      .notNull()
      .references(() => users.id),
    blackId: uuid('black_id')
      .notNull()
      .references(() => users.id),
    loadoutWhite: jsonb('loadout_white').notNull(),
    loadoutBlack: jsonb('loadout_black').notNull(),
    rulesetVersion: text('ruleset_version').notNull(),
    timeControl: text('time_control').notNull(),
    status: text('status').notNull().default('playing'),
    result: text('result'),
    termination: text('termination'),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
  },
  (table) => [
    index('games_white_idx').on(table.whiteId),
    index('games_black_idx').on(table.blackId),
  ],
);

export const gameMoves = pgTable(
  'game_moves',
  {
    gameId: uuid('game_id')
      .notNull()
      .references(() => games.id, { onDelete: 'cascade' }),
    ply: integer('ply').notNull(),
    move: jsonb('move').notNull(),
    notation: text('notation').notNull(),
    clockMsAfter: integer('clock_ms_after').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.gameId, table.ply] })],
);

export const skillStats = pgTable(
  'skill_stats',
  {
    rulesetVersion: text('ruleset_version').notNull(),
    skillId: text('skill_id').notNull(),
    games: integer('games').notNull().default(0),
    wins: integer('wins').notNull().default(0),
    draws: integer('draws').notNull().default(0),
    losses: integer('losses').notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.rulesetVersion, table.skillId] })],
);
