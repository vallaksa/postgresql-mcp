import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { ReadOnlyDatabase } from "./db.js";
import { applyRowLimit } from "./db.js";
import { clampRowLimit } from "./sql.js";

const SCHEMA_PATH = "schema";

export function postgresResourceBaseUrl(databaseUrl: string): URL {
  const resourceBaseUrl = new URL(databaseUrl);
  resourceBaseUrl.protocol = "postgres:";
  resourceBaseUrl.password = "";
  return resourceBaseUrl;
}

export function createPostgreSqlMcpServer(
  db: ReadOnlyDatabase,
  databaseUrl: string,
): McpServer {
  const resourceBaseUrl = postgresResourceBaseUrl(databaseUrl);
  const maxRows = db.maxRowLimit;

  const server = new McpServer({
    name: "postgresql-mcp",
    version: "1.0.0",
  });

  server.registerTool(
    "query",
    {
      description:
        "Run a read-only SQL query (SELECT / WITH / EXPLAIN / SHOW). Executed inside a READ ONLY transaction.",
      inputSchema: {
        sql: z.string().describe("Read-only SQL to execute"),
        limit: z
          .number()
          .int()
          .positive()
          .optional()
          .describe(`Optional row cap (default 100, max ${maxRows})`),
      },
    },
    async ({ sql, limit }) => {
      const capped = clampRowLimit(limit ?? 100, maxRows);
      const sqlToRun = applyRowLimit(sql, capped);
      const result = await db.queryReadOnly(sqlToRun);
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(
              {
                rowCount: result.rowCount,
                fields: result.fields,
                rows: result.rows,
              },
              null,
              2,
            ),
          },
        ],
      };
    },
  );

  server.registerTool(
    "list_tables",
    {
      description: "List base tables in a PostgreSQL schema (default: public).",
      inputSchema: {
        schema: z.string().default("public").describe("Schema name"),
      },
    },
    async ({ schema }) => {
      const tables = await db.listTables(schema);
      return {
        content: [{ type: "text" as const, text: JSON.stringify(tables, null, 2) }],
      };
    },
  );

  server.registerTool(
    "describe_table",
    {
      description: "Describe columns for a table (name, type, nullable, default).",
      inputSchema: {
        table: z.string().describe("Table name"),
        schema: z.string().default("public").describe("Schema name"),
      },
    },
    async ({ table, schema }) => {
      const columns = await db.describeTable(table, schema);
      return {
        content: [{ type: "text" as const, text: JSON.stringify(columns, null, 2) }],
      };
    },
  );

  server.registerResource(
    "table-schema",
    new ResourceTemplate(`${resourceBaseUrl.href}{table}/${SCHEMA_PATH}`, {
      list: async () => {
        const tables = await db.listTables();
        return {
          resources: tables.map((table) => ({
            uri: new URL(`${table}/${SCHEMA_PATH}`, resourceBaseUrl).href,
            name: `${table} schema`,
            mimeType: "application/json",
          })),
        };
      },
    }),
    {
      description: "JSON column metadata for PostgreSQL tables",
      mimeType: "application/json",
    },
    async (uri) => {
      const url = new URL(uri.href);
      const parts = url.pathname.split("/").filter(Boolean);
      const schemaIndex = parts.indexOf(SCHEMA_PATH);
      const tableName = schemaIndex > 0 ? parts[schemaIndex - 1] : parts[0];
      if (!tableName) {
        throw new Error("Invalid schema resource URI");
      }
      const columns = await db.describeTable(tableName);
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: JSON.stringify(columns, null, 2),
          },
        ],
      };
    },
  );

  return server;
}
