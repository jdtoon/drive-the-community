import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync, type SQLInputValue, type SQLOutputValue } from "node:sqlite";
import { fileURLToPath } from "node:url";
import type { GuardianServiceEnv, WorkersAiRunner } from "../src/env.js";

const MIGRATION_PATH = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "migrations",
  "0001_init.sql",
);
const INIT_SQL = readFileSync(MIGRATION_PATH, "utf8");

function toSqlInput(value: unknown): SQLInputValue {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "bigint" ||
    value instanceof Uint8Array
  ) {
    return value;
  }
  if (value === undefined) {
    return null;
  }
  throw new TypeError(`Unsupported SQLite bind value of type ${typeof value}`);
}

function toPlainRow<T>(row: Record<string, SQLOutputValue>): T {
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(row)) {
    out[key] = typeof val === "bigint" ? Number(val) : val;
  }
  return out as T;
}

function buildMeta(changes: number, lastRowId: number): D1Meta & Record<string, unknown> {
  return {
    duration: 0,
    size_after: 0,
    rows_read: 0,
    rows_written: changes,
    last_row_id: lastRowId,
    changed_db: changes > 0,
    changes,
  };
}

class SqliteD1PreparedStatement implements D1PreparedStatement {
  private readonly db: DatabaseSync;
  private readonly sql: string;
  private readonly boundValues: readonly SQLInputValue[];

  constructor(db: DatabaseSync, sql: string, boundValues: readonly SQLInputValue[] = []) {
    this.db = db;
    this.sql = sql;
    this.boundValues = boundValues;
  }

  bind(...values: unknown[]): D1PreparedStatement {
    return new SqliteD1PreparedStatement(this.db, this.sql, values.map(toSqlInput));
  }

  async first<T = unknown>(colName: string): Promise<T | null>;
  async first<T = Record<string, unknown>>(): Promise<T | null>;
  async first<T = unknown>(colName?: string): Promise<T | null> {
    const stmt = this.db.prepare(this.sql);
    const row = stmt.get(...this.boundValues);
    if (row === undefined) {
      return null;
    }
    const plain = toPlainRow<Record<string, unknown>>(row);
    if (colName !== undefined) {
      const value = plain[colName];
      return (value === undefined ? null : value) as T | null;
    }
    return plain as T;
  }

  async run<T = Record<string, unknown>>(): Promise<D1Result<T>> {
    const stmt = this.db.prepare(this.sql);
    const res = stmt.run(...this.boundValues);
    const changes = Number(res.changes);
    const lastRowId = Number(res.lastInsertRowid);
    return {
      success: true,
      meta: buildMeta(changes, lastRowId),
      results: [],
    };
  }

  async all<T = Record<string, unknown>>(): Promise<D1Result<T>> {
    const stmt = this.db.prepare(this.sql);
    const rows = stmt.all(...this.boundValues).map((row) => toPlainRow<T>(row));
    return {
      success: true,
      meta: buildMeta(0, 0),
      results: rows,
    };
  }

  raw<T = unknown[]>(options: { columnNames: true }): Promise<[string[], ...T[]]>;
  raw<T = unknown[]>(options?: { columnNames?: false }): Promise<T[]>;
  async raw<T = unknown[]>(options?: { columnNames?: boolean }): Promise<[string[], ...T[]] | T[]> {
    const stmt = this.db.prepare(this.sql);
    const rows = stmt.all(...this.boundValues);
    const firstRow = rows[0];
    const colNames = firstRow !== undefined ? Object.keys(firstRow) : [];
    const tuples = rows.map((row) => Object.values(row) as unknown as T);
    if (options?.columnNames === true) {
      return [colNames, ...tuples];
    }
    return tuples;
  }
}

export class SqliteD1Adapter implements D1Database {
  readonly rawDb: DatabaseSync;

  constructor() {
    this.rawDb = new DatabaseSync(":memory:");
    this.rawDb.exec(INIT_SQL);
  }

  prepare(query: string): D1PreparedStatement {
    return new SqliteD1PreparedStatement(this.rawDb, query);
  }

  async batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
    const results: D1Result<T>[] = [];
    for (const stmt of statements) {
      results.push(await stmt.all<T>());
    }
    return results;
  }

  async exec(query: string): Promise<D1ExecResult> {
    this.rawDb.exec(query);
    return { count: 1, duration: 0 };
  }

  withSession(): D1DatabaseSession {
    return {
      prepare: (query: string) => this.prepare(query),
      batch: <T = unknown>(statements: D1PreparedStatement[]) => this.batch<T>(statements),
      getBookmark: () => null,
    };
  }

  async dump(): Promise<ArrayBuffer> {
    return new ArrayBuffer(0);
  }

  close(): void {
    this.rawDb.close();
  }
}

export interface GuardianServiceTestHarness {
  readonly env: GuardianServiceEnv;
  readonly db: SqliteD1Adapter;
  close(): void;
}

export interface CreateHarnessOptions {
  readonly aiMode?: string;
  readonly ai?: WorkersAiRunner;
}

export function createGuardianServiceTestHarness(
  options: CreateHarnessOptions = {},
): GuardianServiceTestHarness {
  const db = new SqliteD1Adapter();
  const env: GuardianServiceEnv = {
    DIRECTORY_AUDIT_DB: db,
    AI_MODE: options.aiMode ?? "stub",
    ...(options.ai !== undefined ? { AI: options.ai } : {}),
  };

  return {
    env,
    db,
    close(): void {
      db.close();
    },
  };
}

export function getAllAuditEventsRaw(adapter: SqliteD1Adapter): Record<string, unknown>[] {
  return adapter.rawDb
    .prepare("SELECT * FROM audit_events ORDER BY created_at DESC, id DESC")
    .all()
    .map((row) => toPlainRow<Record<string, unknown>>(row));
}

export function getAllModerationQueueRaw(adapter: SqliteD1Adapter): Record<string, unknown>[] {
  return adapter.rawDb
    .prepare("SELECT * FROM moderation_queue ORDER BY created_at DESC, id DESC")
    .all()
    .map((row) => toPlainRow<Record<string, unknown>>(row));
}

export function getAllRegionControlsRaw(adapter: SqliteD1Adapter): Record<string, unknown>[] {
  return adapter.rawDb
    .prepare("SELECT * FROM region_controls ORDER BY region_shard ASC")
    .all()
    .map((row) => toPlainRow<Record<string, unknown>>(row));
}

export function collectAllDbStrings(adapter: SqliteD1Adapter): string[] {
  const tables = ["audit_events", "moderation_queue", "region_controls"];
  const strings: string[] = [];
  for (const table of tables) {
    const rows = adapter.rawDb.prepare(`SELECT * FROM ${table}`).all();
    for (const row of rows) {
      for (const val of Object.values(row)) {
        if (typeof val === "string") {
          strings.push(val);
        }
      }
    }
  }
  return strings;
}
