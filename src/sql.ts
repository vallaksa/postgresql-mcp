const FORBIDDEN =
  /\b(INSERT|UPDATE|DELETE|MERGE|UPSERT|DROP|ALTER|CREATE|TRUNCATE|GRANT|REVOKE|COPY|CALL|DO|SET|RESET|VACUUM|REINDEX|CLUSTER|COMMENT|SECURITY|LOCK)\b/i;

export function isReadOnlySql(sql: string): boolean {
  const trimmed = sql.trim();
  if (!trimmed) return false;

  const withoutLineComments = trimmed
    .replace(/--[^\n]*/g, " ")
    .replace(/\/\*[\s\S]*?\*\//g, " ");

  if (FORBIDDEN.test(withoutLineComments)) return false;

  const first = withoutLineComments.trim().split(/\s+/)[0]?.toUpperCase();
  return (
    first === "SELECT" ||
    first === "WITH" ||
    first === "EXPLAIN" ||
    first === "SHOW" ||
    first === "TABLE"
  );
}

export function clampRowLimit(limit: number, maxRows: number): number {
  if (!Number.isFinite(limit) || limit < 1) return Math.min(100, maxRows);
  return Math.min(Math.floor(limit), maxRows);
}
