import { start, boss, sql } from "../services/db";
import { pool } from "../services/auth";
export default defineNitroPlugin(async (app) => {
  await start();
  app.hooks.hook("close", async () => {
    await boss.stop();
    await pool.end();
    await sql.end();
  });
});
