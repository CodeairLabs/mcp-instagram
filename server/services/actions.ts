import { base, env } from "./config.ts";
import { check } from "./auth.ts";
import { sql, enqueue } from "./db.ts";
import { account, credential, graph } from "./instagram.ts";
import { tools, permitted, type Tool } from "./tools.ts";
import { read } from "./operations.ts";
export async function decide(owner: string, id: string, approve: boolean) {
  return sql.begin(async (tx) => {
    const [row] =
      await tx`update actions set status=${approve ? "APPROVED" : "REJECTED"} where owner=${owner} and id=${id} and status='PENDING_APPROVAL' and expires>now() returning id`;
    check(row, 409);
    if (approve) {
      check(await enqueue(tx, "execute", { id }), 503);
      await tx`update actions set status='QUEUED' where id=${id}`;
    }
    return { status: approve ? "QUEUED" : "REJECTED" };
  });
}
export async function invoke(
  owner: string,
  scopes: string[],
  name: Tool,
  input: unknown,
) {
  check(permitted(name, scopes), 403);
  const tool = tools[name],
    p: any = tool.schema.parse(input);
  const id = p.account_id;
  const target = id ? await account(owner, id) : null;
  await sql`insert into audit_logs(owner,account,tool) values(${owner},${id || null},${name})`;
  if (name === "connect_account") return { url: base + "/accounts" };
  if (name === "list_accounts")
    return {
      accounts:
        await sql`select id,username,alias,type,status from instagram_accounts where owner=${owner}`,
    };
  check(target);
  if (name === "get_account_status") return target;
  if (name === "list_actions")
    return sql`select id,status,operation,created from actions where owner=${owner} and account=${id} order by created desc limit 100`;
  if (name === "get_action" || name === "cancel_action") {
    const [row] =
      await sql`select id,status,operation,result,error,expires from actions where owner=${owner} and account=${id} and id=${p.action_id}`;
    check(row, 404);
    if (name === "get_action") return row;
    check(permitted(row.operation, scopes), 403);
    const [cancelled] =
      await sql`update actions set status='CANCELLED' where owner=${owner} and id=${row.id} and status='PENDING_APPROVAL' and expires>now() returning status`;
    check(cancelled, 409);
    return cancelled;
  }
  if (name !== "disconnect_account")
    check(target.status === "CONNECTED" && target.expires > new Date(), 409);
  if (tool.write) {
    const ttl = env.APPROVAL_TTL_SECONDS;
    const [a] =
      await sql`insert into actions(owner,account,operation,payload,expires) values(${owner},${id},${name},${sql.json(p)},now()+${ttl}*interval '1 second') returning id,status`;
    return {
      action_id: a!.id,
      status: a!.status,
      operation: name,
      account: "@" + target.username,
      preview: p,
      approval_url: base + "/approvals/" + a!.id,
      expires_in: ttl,
    };
  }
  const token = await credential(owner, id);
  const data = await read(graph(token, id), target.ig, name, p);
  return {
    untrusted_instagram_data: JSON.parse(
      JSON.stringify(data, (k, v) =>
        ["paging", "access_token"].includes(k)
          ? undefined
          : typeof v === "string"
            ? v.replaceAll(token, "[redacted]")
            : v,
      ),
    ),
  };
}
