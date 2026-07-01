export type TransportMode = "stdio" | "http";

export type HttpConfig = {
  host: string;
  port: number;
  path: string;
  apiKey: string | undefined;
};

export function resolveTransportMode(argv: string[]): TransportMode {
  const fromEnv = process.env.MCP_TRANSPORT?.toLowerCase();
  if (fromEnv === "http" || fromEnv === "stdio") {
    return fromEnv;
  }

  const positional = argv.filter(
    (arg) => !arg.startsWith("postgresql://") && !arg.startsWith("postgres://"),
  );
  const mode = positional[0]?.toLowerCase();
  if (mode === "http" || mode === "stdio") {
    return mode;
  }

  return "stdio";
}

export function resolveHttpConfig(): HttpConfig {
  const host = process.env.HOST ?? process.env.MCP_HOST ?? "0.0.0.0";
  const port = Number.parseInt(process.env.PORT ?? process.env.MCP_PORT ?? "3000", 10);
  const path = normalizeHttpPath(process.env.MCP_HTTP_PATH ?? "/mcp");
  const apiKey = process.env.MCP_API_KEY?.trim() || undefined;

  if (!Number.isFinite(port) || port < 1 || port > 65535) {
    throw new Error("PORT / MCP_PORT must be a valid TCP port.");
  }

  assertHttpAuth(host, apiKey);

  return { host, port, path, apiKey };
}

function normalizeHttpPath(path: string): string {
  const trimmed = path.trim();
  if (!trimmed.startsWith("/")) {
    return `/${trimmed}`;
  }
  return trimmed.replace(/\/+$/, "") || "/mcp";
}

function assertHttpAuth(host: string, apiKey: string | undefined): void {
  const isLoopback = host === "127.0.0.1" || host === "localhost" || host === "::1";
  if (apiKey) {
    return;
  }

  if (isLoopback) {
    console.warn(
      "[postgresql-mcp] MCP_API_KEY is not set. HTTP auth is disabled (loopback bind only).",
    );
    return;
  }

  throw new Error(
    "MCP_API_KEY is required when binding to a non-loopback host. Set MCP_API_KEY or bind to 127.0.0.1.",
  );
}

export function isAuthorizedRequest(
  authorizationHeader: string | undefined,
  apiKey: string | undefined,
): boolean {
  if (!apiKey) {
    return true;
  }

  const token = authorizationHeader?.replace(/^Bearer\s+/i, "").trim();
  return token === apiKey;
}
