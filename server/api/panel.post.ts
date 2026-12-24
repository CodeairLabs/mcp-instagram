import { z } from "zod";
import { check, member, register } from "../services/auth";
import { sql } from "../services/db";
import { connect } from "../services/instagram";
import { base, instagramEnabled } from "../services/config";
import { digest, opaque } from "../services/security";
import { decide, invoke } from "../services/actions";
export default defineEventHandler(async (e) => {
  const b = await readValidatedBody(
    e,
    z.object({
      op: z.string(),
      id: z.string().optional(),
      value: z.string().max(512).default(""),
      email: z.email().optional(),
    }).parse,
  );
  if (b.op === "join") {
    await register(
      z.email().parse(b.email).toLowerCase(),
      b.value,
      false,
      digest(z.string().parse(b.id)),
    );
    return { ok: true };
  }
  const user = await member(e),
    { owner } = user;
  if (b.op === "connect") return { url: await connect(owner) };
  if (b.op === "alias") {
    await sql`update instagram_accounts set alias=${z.string().max(80).parse(b.value)} where owner=${owner} and id=${z.uuid().parse(b.id)}`;
    return { ok: true };
  }
  if (b.op === "disconnect")
    return invoke(owner, ["instagram:accounts"], "disconnect_account", {
      account_id: b.id,
    });
  if (["approve", "reject"].includes(b.op))
    return decide(owner, z.uuid().parse(b.id), b.op === "approve");
  if (b.op === "revoke") {
    await sql`delete from grants where owner=${owner} and client=${z.string().parse(b.id)}`;
    return { ok: true };
  }
  if (b.op === "invite") {
    check(user.admin, 403);
    const token = opaque();
    await sql`insert into invitations values(${digest(token)},${z.email().parse(b.email).toLowerCase()},now()+interval '1 day') on conflict(email) do update set hash=excluded.hash,expires=excluded.expires`;
    return { url: base + "/login#" + token };
  }
  if (b.op === "block" || b.op === "unblock") {
    check(user.admin, 403);
    const id = z.string().parse(b.id);
    await sql.begin(async (tx) => {
      check(
        (
          await tx`update members set blocked=${b.op === "block"} where owner=${id} and not admin returning owner`
        ).length,
      );
      await tx`delete from grants where owner=${id}`;
      await tx`delete from sessions where "userId"=${id}`;
      await tx`update actions set status='CANCELLED' where owner=${id} and status in ('PENDING_APPROVAL','QUEUED')`;
    });
    return { ok: true };
  }
  check(b.op === "load");
  const [accounts, actions, logs, clients, users, health] = await Promise.all([
    sql`select id,username,type,status,alias,permissions,expires from instagram_accounts where owner=${owner} order by username`,
    sql`select a.*,i.username,(select json_agg(ev order by at) from action_events ev where ev.action=a.id) as events from actions a join instagram_accounts i on a.account=i.id where a.owner=${owner} order by (a.status='PENDING_APPROVAL') desc,a.created desc limit 200`,
    sql`select * from audit_logs where owner=${owner} order by at desc limit 200`,
    sql`select distinct client,name,scopes,redirect from grants join oauth_clients on client=id where owner=${owner} and challenge is null and expires>now()`,
    user.admin
      ? sql`select owner,email,blocked,admin from members join users on owner=id`
      : [],
    user.admin
      ? sql`select (select max(at) from heartbeat) as heartbeat,count(*) as queued from actions where status='QUEUED'`
      : [],
  ]);
  return {
    user,
    accounts,
    actions,
    logs,
    clients,
    users,
    health: health[0],
    instagramEnabled,
    endpoint: base + "/api/mcp",
  };
});
