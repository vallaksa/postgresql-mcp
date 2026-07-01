import type { IncomingMessage, ServerResponse } from "node:http";
import type { NextFunction, Request, Response } from "express";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createMcpExpressApp } from "@modelcontextprotocol/sdk/server/express.js";
import { createPostgreSqlMcpServer } from "./createServer.js";
import { isAuthorizedRequest, type HttpConfig } from "./config.js";
import type { ReadOnlyDatabase } from "./db.js";

function methodNotAllowed(res: ServerResponse): void {
  res.writeHead(405, { "Content-Type": "application/json" });
  res.end(
    JSON.stringify({
      jsonrpc: "2.0",
      error: { code: -32000, message: "Method not allowed." },
      id: null,
    }),
  );
}

function unauthorized(res: ServerResponse): void {
  res.writeHead(401, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "Unauthorized" }));
}

async function handleMcpPost(
  db: ReadOnlyDatabase,
  databaseUrl: string,
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse,
): Promise<void> {
  const server = createPostgreSqlMcpServer(db, databaseUrl);
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
  });

  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
    res.on("close", () => {
      void transport.close();
      void server.close();
    });
  } catch (error) {
    console.error("[postgresql-mcp] MCP request error:", error);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json");
      res.end(
        JSON.stringify({
          jsonrpc: "2.0",
          error: { code: -32603, message: "Internal server error" },
          id: null,
        }),
      );
    }
  }
}

export async function runHttpTransport(
  db: ReadOnlyDatabase,
  databaseUrl: string,
  config: HttpConfig,
): Promise<void> {
  const app = createMcpExpressApp({ host: config.host });
  const mcpPath = config.path;

  app.get("/health", (_req: Request, res: Response) => {
    res.json({ status: "ok", transport: "streamable-http" });
  });

  app.use(mcpPath, (req: Request, res: Response, next: NextFunction) => {
    if (!isAuthorizedRequest(req.headers.authorization, config.apiKey)) {
      unauthorized(res);
      return;
    }
    next();
  });

  app.post(mcpPath, async (req: Request, res: Response) => {
    await handleMcpPost(db, databaseUrl, req, res);
  });

  app.get(mcpPath, (_req: Request, res: Response) => {
    methodNotAllowed(res);
  });

  app.delete(mcpPath, (_req: Request, res: Response) => {
    methodNotAllowed(res);
  });

  const httpServer = app.listen(config.port, config.host, (error?: Error) => {
    if (error) {
      console.error("[postgresql-mcp] Failed to start HTTP server:", error);
      process.exit(1);
    }
    console.error(
      `[postgresql-mcp] Streamable HTTP listening on http://${config.host}:${config.port}${mcpPath}`,
    );
  });

  await new Promise<void>((resolve) => {
    httpServer.once("listening", () => resolve());
  });

  const shutdown = async () => {
    await new Promise<void>((resolve) => {
      httpServer.close(() => resolve());
    });
    await db.close();
    process.exit(0);
  };

  process.removeAllListeners("SIGINT");
  process.removeAllListeners("SIGTERM");
  process.on("SIGINT", () => {
    void shutdown();
  });
  process.on("SIGTERM", () => {
    void shutdown();
  });
}
