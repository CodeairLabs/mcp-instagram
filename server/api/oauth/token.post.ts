import { z } from "zod";
import { resource } from "../../services/oauth";
import { sql } from "../../services/db";
import { opaque, digest } from "../../services/security";
export default defineEventHandler(async (e) => {
  const body = z
    .object({
      grant_type: z.literal("authorization_code"),
      code: z.string(),
      client_id: z.string(),
      redirect_uri: z.string(),
      code_verifier: z.string().regex(/^[\w.~-]{43,128}$/),
      resource: z.literal(resource).optional(),
    })
    .safeParse(await readBody(e));
  if (body.success) {
    const b = body.data,
      token = opaque();
    const [row] =
      await sql`update grants set hash=${digest(token)},challenge=null,expires=now()+interval '1 hour' where hash=${digest(b.code)} and challenge=${digest(b.code_verifier)} and client=${b.client_id} and redirect=${b.redirect_uri} and expires>now() returning scopes`;
    if (row)
      return {
        access_token: token,
        token_type: "Bearer",
        expires_in: 3600,
        scope: row.scopes.join(" "),
      };
  }
  setResponseStatus(e, 400);
  return { error: "invalid_grant" };
});
