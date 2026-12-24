import { member } from "../../services/auth";
import { consent } from "../../services/oauth";
import { sql } from "../../services/db";
import { opaque, digest } from "../../services/security";
export default defineEventHandler(async (e) => {
  const { owner } = await member(e),
    body = await readBody(e);
  const { args, requested, name } = await consent(body.request);
  if (body.allow !== true)
    return { name, requested, redirect: args.redirect_uri };
  const code = opaque(),
    url = new URL(args.redirect_uri);
  await sql`insert into grants values(${digest(code)},${owner},${args.client_id},${args.redirect_uri},${args.code_challenge},${requested},now()+interval '90 seconds')`;
  url.searchParams.set("code", code);
  if (args.state) url.searchParams.set("state", args.state);
  return { location: url.href };
});
