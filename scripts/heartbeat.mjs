import postgres from "postgres";
const sql = postgres(process.env.DATABASE_URL);
const rows =
  await sql`select id from heartbeat where at>now()-interval '45 seconds'`;
await sql.end();
process.exit(rows.length ? 0 : 1);
