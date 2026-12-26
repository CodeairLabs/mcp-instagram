import postgres from "postgres";
import { PgBoss } from "pg-boss";
import { env, log } from "./config.ts";
export const sql = postgres(env.DATABASE_URL, { onnotice: () => {} });
export const boss = new PgBoss(env.DATABASE_URL);
boss.on("error", () => log.error("Queue error"));
export async function start() {
  await boss.start();
  for (const name of ["execute", "maintenance", "webhook", "refresh"])
    await boss.createQueue(name, {
      retryLimit: 5,
      retryDelay: 5,
      retryBackoff: true,
      expireInSeconds: 600,
    });
}
export function enqueue(
  tx: postgres.TransactionSql,
  name: string,
  data: object,
) {
  return boss.send(name, data, {
    db: {
      async executeSql(query, values = []) {
        // pg-boss passes pre-serialized JSON. Bind strings as text (oid 25) so
        // postgres.js does not JSON-encode them a second time.
        const params = values.map((value) =>
          typeof value === "string" ? tx.typed(value as never, 25) : value,
        );
        return { rows: await tx.unsafe(query, params as never[]) };
      },
    },
  });
}
