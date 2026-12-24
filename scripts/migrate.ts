import { getMigrations } from "better-auth/db/migration";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import pg from "pg";
import postgres from "postgres";
import { authModels } from "../server/services/auth-models.ts";

const url = process.env.DATABASE_URL;
if (!url) throw Error("DATABASE_URL is required for migrations");
const pool = new pg.Pool({ connectionString: url });
const sql = postgres(url);
try {
  console.log("Migrating Better Auth tables");
  await (
    await getMigrations({ database: pool, ...authModels })
  ).runMigrations();
  console.log("Migrating application tables");
  await migrate(drizzle(sql), { migrationsFolder: "migrations" });
  console.log("Migrations complete");
} finally {
  await Promise.all([sql.end(), pool.end()]);
}
