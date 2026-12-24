import { ofetch } from "ofetch";
import { z } from "zod";
import { env, instagramEnabled } from "./config.ts";
import { sql } from "./db.ts";
import { open, seal, opaque, digest } from "./security.ts";
import { check } from "./auth.ts";
export const permissions = [
  "instagram_business_basic",
  "instagram_business_content_publish",
  "instagram_business_manage_comments",
  "instagram_business_manage_messages",
];
export async function connect(owner: string) {
  check(instagramEnabled, 503);
  const state = opaque();
  await sql`insert into states values(${digest(state)},${owner},now()+interval '10 minutes')`;
  return (
    "https://www.instagram.com/oauth/authorize?" +
    new URLSearchParams({
      client_id: env.INSTAGRAM_APP_ID,
      redirect_uri: env.INSTAGRAM_REDIRECT_URI,
      response_type: "code",
      scope: permissions.join(","),
      state,
      force_authentication: "1",
    })
  );
}
const root = "https://graph.instagram.com/";
const options = { timeout: 20000, retry: 0, redirect: "error" as const };
const long = z.object({
  access_token: z.string().min(1),
  expires_in: z.number().positive(),
});
export function graph(token: string, accountId?: string) {
  return async (
    path: string,
    params: Record<string, unknown> = {},
    method: "GET" | "POST" | "DELETE" = "GET",
  ) => {
    if (accountId) {
      const [budget] =
        await sql`insert into api_windows values(${accountId},date_trunc('minute',now()),1)
on conflict(account) do update set minute=excluded.minute,calls=case when api_windows.minute=excluded.minute then api_windows.calls+1 else 1 end returning calls`;
      check(budget && budget.calls <= 60, 429);
    }
    try {
      const result = await ofetch(
        root + env.INSTAGRAM_API_VERSION + "/" + path,
        {
          ...options,
          method,
          headers: { Authorization: "Bearer " + token },
          ...(method === "GET" ? { query: params } : { body: params }),
        },
      );
      return result;
    } catch (e: any) {
      // eslint-disable-next-line preserve-caught-error -- Request errors contain credentials.
      throw Error(
        e.status >= 400 && e.status < 500
          ? "Meta rejected request"
          : "Uncertain Meta response",
      );
    }
  };
}
export async function callback(owner: string, state: string, code: string) {
  check(instagramEnabled, 503);
  check(
    (
      await sql`delete from states where hash=${digest(state)} and owner=${owner} and expires>now() returning owner`
    ).length,
  );
  const form = new FormData();
  for (const [k, v] of Object.entries({
    client_id: env.INSTAGRAM_APP_ID,
    client_secret: env.INSTAGRAM_APP_SECRET,
    grant_type: "authorization_code",
    redirect_uri: env.INSTAGRAM_REDIRECT_URI,
    code,
  }))
    form.set(k, v);
  const short = await ofetch("https://api.instagram.com/oauth/access_token", {
    ...options,
    method: "POST",
    body: form,
  });
  const token = long.parse(
    await ofetch(root + "access_token", {
      ...options,
      query: {
        grant_type: "ig_exchange_token",
        client_secret: env.INSTAGRAM_APP_SECRET,
        access_token: short.access_token,
      },
    }),
  );
  const profile = z
    .object({
      user_id: z.string().regex(/^\d+$/),
      username: z.string(),
      account_type: z.string(),
    })
    .parse(
      await graph(token.access_token)("me", {
        fields: "user_id,username,account_type",
      }),
    );
  const granted = Array.isArray(short.permissions)
    ? short.permissions
    : String(short.permissions || "")
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean);
  await sql.begin(async (tx) => {
    const [row] =
      await tx`insert into instagram_accounts(owner,ig,username,type,permissions,expires) values(${owner},${profile.user_id},${profile.username},${profile.account_type},${granted},now()+${token.expires_in}*interval '1 second') on conflict(owner,ig) do update set username=excluded.username,type=excluded.type,permissions=excluded.permissions,expires=excluded.expires,status='CONNECTED' returning id`;
    await tx`insert into instagram_credentials values(${row!.id},${seal(token.access_token, row!.id, env.TOKEN_ENCRYPTION_KEY)}) on conflict(account) do update set secret=excluded.secret`;
  });
}
export async function account(owner: string, id: string) {
  const [row] =
    await sql`select id,ig,username,alias,type,permissions,status,expires from instagram_accounts where owner=${owner} and id=${id}`;
  check(row, 404);
  return row;
}
export async function credential(owner: string, id: string) {
  check(instagramEnabled, 503);
  const [row] =
    await sql`select secret from instagram_credentials join instagram_accounts on id=account where owner=${owner} and account=${id} and expires>now() and status='CONNECTED'`;
  check(row, 409);
  return open(row.secret, id, [
    env.TOKEN_ENCRYPTION_KEY,
    ...env.TOKEN_PREVIOUS_KEYS,
  ]);
}
export async function refresh(owner: string, id: string) {
  check(instagramEnabled, 503);
  const token = await credential(owner, id);
  const t = long.parse(
    await ofetch(root + "refresh_access_token", {
      ...options,
      query: { grant_type: "ig_refresh_token", access_token: token },
    }),
  );
  await sql.begin(async (tx) => {
    const [current] =
      await tx`select secret from instagram_credentials where account=${id} for update`;
    if (
      !current ||
      open(current.secret, id, [
        env.TOKEN_ENCRYPTION_KEY,
        ...env.TOKEN_PREVIOUS_KEYS,
      ]) !== token
    )
      return;
    await tx`update instagram_credentials set secret=${seal(t.access_token, id, env.TOKEN_ENCRYPTION_KEY)} where account=${id}`;
    await tx`update instagram_accounts set expires=now()+${t.expires_in}*interval '1 second' where id=${id} and owner=${owner}`;
  });
}
