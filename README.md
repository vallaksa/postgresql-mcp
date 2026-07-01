# PostgreSQL MCP

Read-only [Model Context Protocol](https://modelcontextprotocol.io) server for PostgreSQL. Gives LLM agents safe SQL access: schema discovery, table metadata, and `SELECT` queries inside `READ ONLY` transactions.

Built as a maintained alternative to the deprecated `@modelcontextprotocol/server-postgres` package.

## Features

- **`query`** — read-only SQL (`SELECT`, `WITH`, `EXPLAIN`, `SHOW`) with row caps
- **`list_tables`** — list tables in a schema
- **`describe_table`** — column names, types, nullability, defaults
- **Resources** — per-table schema JSON via MCP resources
- **Safety** — SQL keyword guard + `BEGIN READ ONLY` transactions
- **Config** — connection string via CLI arg or `DATABASE_URL` / `MCP_POSTGRES_URL`

## Quick start

```bash
git clone https://github.com/vallaksa/postgresql-mcp.git
cd postgresql-mcp
npm install
npm run build
```

Run with a connection string:

```bash
export DATABASE_URL="postgresql://mcp_reader:password@localhost:5432/devstrom"
npm start
```

Or pass the URL as the first argument:

```bash
node dist/index.js "postgresql://mcp_reader:password@localhost:5432/devstrom"
```

## Cursor / Claude Desktop

Add to `.cursor/mcp.json` or Claude config:

```json
{
  "mcpServers": {
    "postgresql": {
      "command": "node",
      "args": [
        "/absolute/path/to/postgresql-mcp/dist/index.js",
        "postgresql://mcp_reader:password@localhost:5432/devstrom"
      ]
    }
  }
}
```

After publishing to npm:

```json
{
  "mcpServers": {
    "postgresql": {
      "command": "npx",
      "args": ["-y", "postgresql-mcp", "postgresql://mcp_reader:password@localhost:5432/devstrom"]
    }
  }
}
```

## Read-only database user

Create a dedicated reader (example for Dev-Strom):

```bash
psql -U postgres -d devstrom -f scripts/setup_readonly_user.sql
```

Set `MCP_READER_PASSWORD` before running the script.

## Environment variables

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `MCP_POSTGRES_URL` | Alias for `DATABASE_URL` |
| `MCP_MAX_ROWS` | Max rows per query (default `100`, max `1000`) |

## Dev-Strom integration

In Dev-Strom, point `scripts/start_mcp.sh` at this server and set `MCP_POSTGRES_URL` in `.env`.

## Development

```bash
npm test
npm run typecheck
npm run dev -- "postgresql://..."
```

## License

MIT
