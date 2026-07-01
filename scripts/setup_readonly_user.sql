-- Create read-only MCP user for PostgreSQL MCP server
-- Usage: MCP_READER_PASSWORD='your-password' psql -U postgres -d devstrom -v ON_ERROR_STOP=1 -f scripts/setup_readonly_user.sql

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'mcp_reader') THEN
    EXECUTE format(
      'CREATE ROLE mcp_reader LOGIN PASSWORD %L',
      coalesce(nullif(current_setting('mcp.reader_password', true), ''), 'mcp_reader_change_me')
    );
  END IF;
END
$$;

GRANT CONNECT ON DATABASE devstrom TO mcp_reader;
GRANT USAGE ON SCHEMA public TO mcp_reader;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO mcp_reader;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO mcp_reader;
