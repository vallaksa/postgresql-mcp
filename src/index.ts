#!/usr/bin/env node
import { resolveHttpConfig, resolveTransportMode } from "./config.js";
import {
  ReadOnlyDatabase,
  resolveDatabaseUrl,
  resolveMaxRows,
} from "./db.js";
import { runHttpTransport } from "./http.js";
import { runStdioTransport } from "./stdio.js";

async function main(): Promise<void> {
  const databaseUrl = resolveDatabaseUrl(process.argv.slice(2));
  const maxRows = resolveMaxRows();
  const db = new ReadOnlyDatabase(databaseUrl, maxRows);
  const mode = resolveTransportMode(process.argv.slice(2));

  const shutdown = async () => {
    await db.close();
    process.exit(0);
  };

  process.on("SIGINT", () => {
    void shutdown();
  });
  process.on("SIGTERM", () => {
    void shutdown();
  });

  if (mode === "http") {
    const httpConfig = resolveHttpConfig();
    await runHttpTransport(db, databaseUrl, httpConfig);
    return;
  }

  await runStdioTransport(db, databaseUrl);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
