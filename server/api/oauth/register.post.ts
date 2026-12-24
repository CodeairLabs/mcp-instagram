import { z } from "zod";
import { opaque } from "../../services/security";
import { redirect } from "../../services/oauth";
import { sql } from "../../services/db";
export default defineEventHandler(async (e) => {
  const body = await readValidatedBody(
    e,
    z.object({
      client_name: z.string().max(100).default("Unnamed client"),
      redirect_uris: z.array(redirect).min(1).max(10),
      token_endpoint_auth_method: z.literal("none").optional(),
    }).parse,
  );
  const id = opaque();
  await sql`insert into oauth_clients values(${id},${body.client_name},${body.redirect_uris})`;
  setResponseStatus(e, 201);
  return {
    ...body,
    client_id: id,
    token_endpoint_auth_method: "none",
    grant_types: ["authorization_code"],
    response_types: ["code"],
  };
});
