import { boss, sql, start } from "../server/services/db.ts";
import { env, log } from "../server/services/config.ts";
import { credential, graph, refresh } from "../server/services/instagram.ts";
import { execute } from "../server/services/operations.ts";
import { setTimeout as delay } from "node:timers/promises";
await start();
await boss.work<{ id: string }>(
  "execute",
  { localConcurrency: env.WORKER_CONCURRENCY },
  async ([job]) => {
    const { id } = job!.data;
    const [a] =
      await sql`update actions set status='PROCESSING' where id=${id} and status='QUEUED' returning *`;
    if (!a) return;
    let started = false;
    try {
      const [target] =
        await sql`select ig from instagram_accounts join members using(owner) where id=${a.account} and owner=${a.owner} and not blocked`;
      if (!target) throw Error("Blocked");
      if (a.operation === "disconnect_account") {
        await sql.begin(async (tx) => {
          await tx`delete from instagram_credentials where account=${a.account}`;
          await tx`update instagram_accounts set status='DISCONNECTED' where id=${a.account}`;
          await tx`update actions set status='SUCCEEDED' where id=${id}`;
        });
        return;
      }
      const api = graph(await credential(a.owner, a.account), a.account);
      const deadline = Date.now() + 480000;
      const result = await execute(
        async (path, data, method) => {
          if (Date.now() > deadline) throw Error("Timeout");
          await delay(500);
          if (method && method !== "GET") started = true;
          return api(path, data, method);
        },
        target.ig,
        a.operation,
        a.payload,
      );
      await sql.begin(async (tx) => {
        if (
          result.permalink !== undefined ||
          ["prepare_photo", "prepare_carousel", "prepare_reel"].includes(
            a.operation,
          )
        )
          await tx`insert into publications values(${id},${result.id},${result.permalink || null})`;
        await tx`update actions set status='SUCCEEDED',result=${tx.json(result)} where id=${id} and status='PROCESSING'`;
      });
    } catch (error) {
      const uncertain =
        started &&
        !(error instanceof Error && error.message === "Meta rejected request");
      await sql`update actions set status=${uncertain ? "UNKNOWN" : "FAILED"},error=${uncertain ? "Check Instagram before retrying" : "Check permissions, media and reply window"} where id=${id} and status='PROCESSING'`;
      log.warn({ id }, "Action incomplete");
    }
  },
);
await boss.work<{ hash: string }>("webhook", async ([job]) => {
  await sql`update webhook_events set processed=now() where hash=${job!.data.hash}`;
});
await boss.work<{ owner: string; id: string }>("refresh", async ([job]) => {
  const { owner, id } = job!.data;
  try {
    await refresh(owner, id);
  } catch {
    throw Error("Refresh failed");
  }
});
await boss.work("maintenance", async () => {
  await sql`update actions set status='EXPIRED' where status='PENDING_APPROVAL' and expires<=now()`;
  await sql`update actions set status='UNKNOWN',error='Worker interrupted. Verify manually.' where status='PROCESSING' and updated<now()-interval '11 minutes'`;
  await sql`update instagram_accounts set status='EXPIRED' where status='CONNECTED' and expires<=now()`;
  for (const table of ["states", "invitations", "grants"])
    await sql`delete from ${sql(table)} where expires<=now()`;
  await sql`delete from webhook_events where received<now()-interval '30 days'`;
  for (const row of await sql`select owner,id from instagram_accounts join members using(owner) where status='CONNECTED' and not blocked and expires<now()+interval '7 days'`)
    await boss.send(
      "refresh",
      { owner: row.owner, id: row.id },
      { singletonKey: row.id, singletonSeconds: 21600 },
    );
  for (const row of await sql`select id from actions where status='QUEUED' and updated<now()-interval '5 minutes'`)
    await boss.send(
      "execute",
      { id: row.id },
      { singletonKey: row.id, singletonSeconds: 300 },
    );
});
await boss.schedule("maintenance", "* * * * *");
async function pulse() {
  await sql`insert into heartbeat values(1,now()) on conflict(id) do update set at=now()`;
}
await pulse();
setInterval(() => void pulse(), 15000);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, async () => {
    await boss.stop({ timeout: 500000 });
    await sql.end();
    process.exit(0);
  });
log.info("Worker ready");
