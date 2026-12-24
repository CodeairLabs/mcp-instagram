import { betterAuth } from "better-auth";
import pg from "pg";
import { createError, getRequestHeaders, type H3Event } from "h3";
import { base, env } from "./config.ts";
import { sql } from "./db.ts";
export const pool = new pg.Pool({ connectionString: env.DATABASE_URL });
export const auth = betterAuth({
  database: pool,
  baseURL: base,
  secret: env.BETTER_AUTH_SECRET,
  user: { modelName: "users" },
  session: { modelName: "sessions" },
  account: { modelName: "accounts" },
  verification: { modelName: "verifications" },
  emailAndPassword: { enabled: true, minPasswordLength: 12, autoSignIn: false },
});
export function check(value: unknown, statusCode = 400): asserts value {
  if (!value) throw createError({ statusCode });
}
export async function member(event: H3Event) {
  const session = await auth.api.getSession({
    headers: getRequestHeaders(event) as Record<string, string>,
  });
  check(session, 401);
  const [row] =
    await sql`select * from members where owner=${session.user.id} and not blocked`;
  check(row, 403);
  return {
    owner: session.user.id,
    email: session.user.email,
    admin: Boolean(row.admin),
  };
}
export async function register(
  email: string,
  password: string,
  admin = false,
  hash = "",
) {
  await sql.begin(async (tx) => {
    if (admin) {
      await tx`select pg_advisory_xact_lock(8512)`;
      check(!(await tx`select 1 from members where admin`).length, 409);
    } else
      check(
        (
          await tx`delete from invitations where hash=${hash} and email=${email} and expires>now() returning hash`
        ).length,
        403,
      );
    const { user } = await auth.api.signUpEmail({
      body: { email, password, name: email },
    });
    await tx`insert into members(owner,admin) values(${user.id},${admin})`;
  });
}
