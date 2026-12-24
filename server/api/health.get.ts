import { sql } from "../services/db";
export default defineEventHandler(async () => {
  await sql`select 1 from members limit 1`;
  return { ok: true };
});
