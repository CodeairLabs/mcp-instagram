import { createMcpHandler } from "mcp-handler";
import { registerTools } from "../services/registry";
import { invoke } from "../services/actions";
import { digest } from "../services/security";
import { sql } from "../services/db";
import { base } from "../services/config";
import { check } from "../services/auth";
export default defineEventHandler(async (e) => {
  const origin = getHeader(e, "origin");
  check(!origin || origin === base, 403);
  const token = getHeader(e, "authorization")?.match(
    /^Bearer ([\w-]{43})$/i,
  )?.[1];
  const [grant] = token
    ? await sql`select owner,scopes from grants join members using(owner) where hash=${digest(token)} and challenge is null and expires>now() and not blocked`
    : [];
  if (!grant) {
    setResponseHeader(
      e,
      "WWW-Authenticate",
      'Bearer resource_metadata="' +
        base +
        '/.well-known/oauth-protected-resource/api/mcp"',
    );
    throw createError({ statusCode: 401 });
  }
  const handler = createMcpHandler((server) => {
    registerTools(server, grant.scopes, (name, args) =>
      invoke(grant.owner, grant.scopes, name, args),
    );
  });
  return handler(toWebRequest(e));
});
