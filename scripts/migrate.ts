/**
 * Applies db/schema.sql to the database in DATABASE_URL (read from .env.local).
 * Idempotent: every statement uses IF NOT EXISTS. Never prints the URL.
 */
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { neon } from "@neondatabase/serverless";

const root = fileURLToPath(new URL("..", import.meta.url));
const envFile = `${root}.env.local`;
if (existsSync(envFile)) process.loadEnvFile(envFile);

const url = process.env.DATABASE_URL;
if (!url || !/^postgres(ql)?:\/\//.test(url)) {
  console.error(
    "DATABASE_URL is missing from .env.local, or isn't a postgres:// connection string. " +
      "Add the Neon connection string to .env.local and run this again.",
  );
  process.exit(1);
}

const schema = readFileSync(`${root}db/schema.sql`, "utf8");
const statements = schema
  .split("\n")
  .filter((line) => !line.trim().startsWith("--"))
  .join("\n")
  .split(/;\s*(?:\n|$)/)
  .map((s) => s.trim())
  .filter(Boolean);

const sql = neon(url);
for (const statement of statements) {
  await sql.query(statement);
  console.log(`ok: ${statement.split("\n")[0]}`);
}

const [{ count }] = (await sql.query("SELECT count(*)::int AS count FROM claims")) as [{ count: number }];
console.log(`Schema applied. claims table has ${count} row(s).`);
