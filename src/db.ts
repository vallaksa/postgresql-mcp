import pg from "pg";
import { clampRowLimit, isReadOnlySql } from "./sql.js";

export function applyRowLimit(sql: string, limit: number): string {
  const trimmed = sql.trim().replace(/;\s*$/, "");
  const first = trimmed.replace(/--[^\n]*/g, " ").replace(/\/\*[\s\S]*?\*\//g, " ").trim().split(/\s+/)[0]?.toUpperCase();

  if (first === "EXPLAIN" || first === "SHOW" || first === "TABLE") {
    return trimmed;
  }

  if (/\bLIMIT\s+\d+/i.test(trimmed)) {
    return trimmed;
  }

  return `SELECT * FROM (${trimmed}) AS mcp_query LIMIT ${limit}`;
}

export type QueryResult = {
  rows: unknown[];
  rowCount: number;
  fields: string[];
};

export class ReadOnlyDatabase {
  private pool: pg.Pool;
  private maxRows: number;

  constructor(connectionString: string, maxRows: number) {
    this.pool = new pg.Pool({ connectionString });
    this.maxRows = maxRows;
  }

  async queryReadOnly(sql: string): Promise<QueryResult> {
    if (!isReadOnlySql(sql)) {
      throw new Error(
        "Only read-only SQL is allowed (SELECT, WITH, EXPLAIN, SHOW, TABLE).",
      );
    }

    const client = await this.pool.connect();
    try {
      await client.query("BEGIN TRANSACTION READ ONLY");
      const result = await client.query(sql);
      await client.query("ROLLBACK");
      return {
        rows: result.rows,
        rowCount: result.rowCount ?? result.rows.length,
        fields: result.fields.map((f) => f.name),
      };
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  async listTables(schema = "public"): Promise<string[]> {
    const result = await this.queryReadOnly(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = '${schema.replace(/'/g, "''")}' AND table_type = 'BASE TABLE' ORDER BY table_name`,
    );
    return result.rows.map((row) => String((row as { table_name: string }).table_name));
  }

  async describeTable(table: string, schema = "public"): Promise<unknown[]> {
    const safeTable = table.replace(/'/g, "''");
    const safeSchema = schema.replace(/'/g, "''");
    const result = await this.queryReadOnly(
      `SELECT column_name, data_type, is_nullable, column_default
       FROM information_schema.columns
       WHERE table_schema = '${safeSchema}' AND table_name = '${safeTable}'
       ORDER BY ordinal_position`,
    );
    return result.rows;
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

  get maxRowLimit(): number {
    return this.maxRows;
  }
}

export function resolveDatabaseUrl(argv: string[]): string {
  const fromArg = argv.find((a) => a.startsWith("postgresql://") || a.startsWith("postgres://"));
  if (fromArg) return fromArg;

  const fromEnv =
    process.env.DATABASE_URL ??
    process.env.MCP_POSTGRES_URL ??
    process.env.POSTGRES_URL;

  if (fromEnv) return fromEnv;

  throw new Error(
    "Missing database URL. Pass postgresql://... as an argument or set DATABASE_URL / MCP_POSTGRES_URL.",
  );
}

export function resolveMaxRows(): number {
  const raw = process.env.MCP_MAX_ROWS;
  const parsed = raw ? Number.parseInt(raw, 10) : 100;
  if (!Number.isFinite(parsed) || parsed < 1) return 100;
  return Math.min(parsed, 1000);
}
