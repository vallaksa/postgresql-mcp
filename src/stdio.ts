import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createPostgreSqlMcpServer } from "./createServer.js";
import type { ReadOnlyDatabase } from "./db.js";

export async function runStdioTransport(
  db: ReadOnlyDatabase,
  databaseUrl: string,
): Promise<void> {
  const server = createPostgreSqlMcpServer(db, databaseUrl);
  const transport = new StdioServerTransport();
  await server.connect(transport);
}
