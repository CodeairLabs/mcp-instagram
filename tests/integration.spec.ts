import { afterAll, beforeAll, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { start, sql, boss } from "../server/services/db";
import { pool } from "../server/services/auth";
import { decide, invoke } from "../server/services/actions";
import { scopes } from "../server/services/tools";
import { setupServer } from "msw/node";
import { http, HttpResponse } from "msw";
import {
  connect,
  callback,
  credential,
  refresh,
} from "../server/services/instagram";
const api = setupServer(
  http.post("https://api.instagram.com/oauth/access_token", () =>
    HttpResponse.json({
      access_token: "short",
      permissions: ["instagram_business_basic"],
    }),
  ),
  http.get("https://graph.instagram.com/access_token", () =>
    HttpResponse.json({ access_token: "long", expires_in: 50000 }),
  ),
  http.get("https://graph.instagram.com/refresh_access_token", () =>
    HttpResponse.json({ access_token: "fresh", expires_in: 50000 }),
  ),
  http.get("https://graph.instagram.com/:version/me", () =>
    HttpResponse.json({
      user_id: "42",
      username: "studio",
      account_type: "BUSINESS",
    }),
  ),
  http.get("https://graph.instagram.com/:version/42/media", () =>
    HttpResponse.json({ data: [], paging: { next: "long" } }),
  ),
);
const owner = randomUUID();
beforeAll(async () => {
  if (!process.env.DATABASE_URL?.endsWith("_test"))
    throw Error("Use an isolated _test database");
  api.listen({ onUnhandledRequest: "error" });
  await start();
  await sql`insert into users(id,name,email,"emailVerified","createdAt","updatedAt") values(${owner},'Suite',${owner + "@example.org"},true,now(),now())`;
  await sql`insert into members(owner) values(${owner})`;
});
afterAll(async () => {
  api.close();
  await boss.stop();
  await pool.end();
  await sql.end();
});
it("binds state to the owner, encrypts and refreshes credentials, then queues one approved job", async () => {
  const state = new URL(await connect(owner)).searchParams.get("state")!;
  await expect(callback("other", state, "code")).rejects.toThrow();
  await callback(owner, state, "code");
  await expect(callback(owner, state, "code")).rejects.toThrow();
  const [row] =
    await sql`select id,secret from instagram_accounts join instagram_credentials on id=account where owner=${owner}`;
  const account_id = row!.id;
  expect(row!.secret).not.toEqual("long");
  await refresh(owner, account_id);
  expect(await credential(owner, account_id)).toBe("fresh");
  await expect(
    invoke("other", scopes, "list_media", { account_id }),
  ).rejects.toThrow();
  expect(
    JSON.stringify(await invoke(owner, scopes, "list_media", { account_id })),
  ).not.toContain("paging");
  const prepare = () =>
    invoke(owner, scopes, "prepare_photo", {
      account_id,
      image_url: "https://cdn.example.org/item.jpg",
    }) as Promise<any>;
  const { action_id } = await prepare();
  await expect(decide("other", action_id, true)).rejects.toThrow();
  const results = await Promise.allSettled([
    decide(owner, action_id, true),
    decide(owner, action_id, true),
  ]);
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  expect(
    await sql`select id from pgboss.job where name='execute' and data->>'id'=${action_id}`,
  ).toHaveLength(1);
  const expired = await prepare();
  await sql`update actions set expires=now() where id=${expired.action_id}`;
  await expect(decide(owner, expired.action_id, true)).rejects.toThrow();
}, 30000);
