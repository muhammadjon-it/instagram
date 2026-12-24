const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);

// Санҷишҳо ва migration-и нав танҳо дар базаи ҳамин компютер кор мекунанд:
// онҳо ҷадвалҳоро холӣ ё нест карда метавонанд, пас ба базаи умумӣ набояд расанд.
export function localDatabaseUrl(env = process.env) {
  const value = env.LOCAL_DATABASE_URL || env.DATABASE_URL || "";
  if (!URL.canParse(value) || !LOCAL.has(new URL(value).hostname))
    throw new Error(
      "LOCAL_DATABASE_URL бояд базаи ҳамин компютер бошад: docs/database-setup.md",
    );
  return value;
}
