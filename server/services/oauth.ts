import { z } from "zod";
import { base } from "./config.ts";
import { scopes } from "./tools.ts";
import { sql } from "./db.ts";
import { check } from "./auth.ts";
export const resource = base + "/api/mcp";
export const redirect = z.url().refine((s) => {
  const u = new URL(s);
  return (
    !u.hash &&
    !u.username &&
    !u.password &&
    (u.protocol === "https:" ||
      (u.protocol === "http:" &&
        ["127.0.0.1", "localhost", "[::1]"].includes(u.hostname)))
  );
});
export const metadata = {
  issuer: base,
  authorization_endpoint: base + "/authorize",
  token_endpoint: base + "/api/oauth/token",
  registration_endpoint: base + "/api/oauth/register",
  token_endpoint_auth_methods_supported: ["none"],
  response_types_supported: ["code"],
  grant_types_supported: ["authorization_code"],
  code_challenge_methods_supported: ["S256"],
  scopes_supported: scopes,
};
export async function consent(input: unknown) {
  const args = z
    .object({
      response_type: z.literal("code"),
      client_id: z.string(),
      redirect_uri: redirect,
      code_challenge: z.string().regex(/^[\w-]{43}$/),
      code_challenge_method: z.literal("S256"),
      resource: z.literal(resource).optional(),
      state: z.string().max(2048).optional(),
      scope: z.string().default("instagram:read"),
    })
    .parse(input);
  const requested = args.scope.split(" ");
  check(requested.every((s) => scopes.includes(s)));
  const [client] =
    await sql`select name from oauth_clients where id=${args.client_id} and ${args.redirect_uri}=any(redirects)`;
  check(client);
  return { args, requested, name: client.name };
}
