/**
 * Single on-device SQLite database. No servers, no accounts, no analytics.
 */
import { openDatabaseSync, SQLiteDatabase } from 'expo-sqlite';

let db: SQLiteDatabase | null = null;

export function getDb(): SQLiteDatabase {
  if (!db) {
    db = openDatabaseSync('smallplates.db');
    db.execSync('PRAGMA foreign_keys = ON');
    migrate(db);
  }
  return db;
}

/** Test seam: swap in an in-memory database. */
export function setDbForTesting(instance: SQLiteDatabase): void {
  db = instance;
}

const SCHEMA_VERSION = 1;

export function migrate(database: SQLiteDatabase): void {
  const row = database.getFirstSync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  if (current >= SCHEMA_VERSION) return;

  database.withTransactionSync(() => {
    database.execSync(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS gym_profiles (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        bar_weight_kg REAL NOT NULL DEFAULT 20,
        plates_json TEXT NOT NULL DEFAULT '[]',
        is_active INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS custom_exercises (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        equipment TEXT NOT NULL DEFAULT 'barbell',
        muscles_json TEXT NOT NULL DEFAULT '[]',
        increment_kg REAL NOT NULL DEFAULT 2.5,
        rest_seconds INTEGER NOT NULL DEFAULT 120
      );

      CREATE TABLE IF NOT EXISTS workouts (
        id TEXT PRIMARY KEY NOT NULL,
        started_at INTEGER NOT NULL,
        finished_at INTEGER,
        duration_seconds INTEGER NOT NULL DEFAULT 0,
        note TEXT NOT NULL DEFAULT '',
        program_id TEXT,
        program_day_id TEXT,
        session_index INTEGER,
        day_name TEXT,
        is_completed INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS idx_workouts_started ON workouts(started_at DESC);

      CREATE TABLE IF NOT EXISTS exercise_entries (
        id TEXT PRIMARY KEY NOT NULL,
        workout_id TEXT NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
        exercise_id TEXT NOT NULL,
        slot_id TEXT,
        order_index INTEGER NOT NULL DEFAULT 0,
        rest_seconds INTEGER NOT NULL DEFAULT 120
      );
      CREATE INDEX IF NOT EXISTS idx_entries_workout ON exercise_entries(workout_id);

      CREATE TABLE IF NOT EXISTS set_entries (
        id TEXT PRIMARY KEY NOT NULL,
        entry_id TEXT NOT NULL REFERENCES exercise_entries(id) ON DELETE CASCADE,
        exercise_id TEXT NOT NULL,
        order_index INTEGER NOT NULL DEFAULT 0,
        kind TEXT NOT NULL DEFAULT 'working',
        target_weight_kg REAL,
        target_reps INTEGER,
        actual_weight_kg REAL,
        actual_reps INTEGER,
        rpe REAL,
        is_failure INTEGER NOT NULL DEFAULT 0,
        completed_at INTEGER,
        note TEXT NOT NULL DEFAULT ''
      );
      CREATE INDEX IF NOT EXISTS idx_sets_entry ON set_entries(entry_id);
      CREATE INDEX IF NOT EXISTS idx_sets_exercise ON set_entries(exercise_id, completed_at);

      CREATE TABLE IF NOT EXISTS program_runs (
        id TEXT PRIMARY KEY NOT NULL,
        program_id TEXT NOT NULL,
        program_version INTEGER NOT NULL DEFAULT 1,
        started_at INTEGER NOT NULL,
        state_json TEXT NOT NULL DEFAULT '{}',
        is_active INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS pr_state (
        exercise_id TEXT PRIMARY KEY NOT NULL,
        state_json TEXT NOT NULL DEFAULT '{}'
      );

      CREATE TABLE IF NOT EXISTS milestones (
        id TEXT PRIMARY KEY NOT NULL,
        achieved_at INTEGER NOT NULL
      );
    `);
    database.execSync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
  });
}

export function newId(): string {
  // UUID-ish, good enough for a local-only DB.
  const hex = () => Math.floor(Math.random() * 0xffff).toString(16).padStart(4, '0');
  return `${hex()}${hex()}-${hex()}-${hex()}-${hex()}-${hex()}${hex()}${hex()}`;
}
