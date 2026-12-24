import { getMigrations } from "better-auth/db/migration";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { auth, pool } from "../server/services/auth.ts";
import { sql } from "../server/services/db.ts";
await (await getMigrations(auth.options)).runMigrations();
await migrate(drizzle(sql), { migrationsFolder: "migrations" });
await sql.end();
await pool.end();
