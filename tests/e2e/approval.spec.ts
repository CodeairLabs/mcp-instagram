import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { sql } from "../../server/services/db";
import { pool, register } from "../../server/services/auth";
import { opaque, digest } from "../../server/services/security";
test.afterAll(async () => {
  await pool.end();
  await sql.end();
});
test("bind two accounts, authorize a client and approve a photo", async ({
  page,
  request,
}) => {
  if (!process.env.DATABASE_URL?.endsWith("_test"))
    throw Error("Expected test database");
  const email = randomUUID() + "@example.org",
    password = opaque(),
    invite = opaque();
  await sql`insert into invitations values(${digest(invite)},${email},now()+interval '10 minutes')`;
  await register(email, password, false, digest(invite));
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
  for (const code of ["42", "43"]) {
    const response = await page.request.post("/api/panel", {
      headers: { Origin: "http://localhost:3000" },
      data: { op: "connect" },
    });
    const state = new URL((await response.json()).url).searchParams.get(
      "state",
    );
    await page.goto(
      "/api/instagram/callback?" + new URLSearchParams({ state: state!, code }),
    );
    await expect(
      page.getByText("@studio" + code, { exact: false }),
    ).toBeVisible();
  }
  const redirect_uri = "http://127.0.0.1:51312/callback",
    verifier = opaque();
  const { client_id } = await (
    await request.post("/api/oauth/register", {
      data: { redirect_uris: [redirect_uri], client_name: "Suite" },
    })
  ).json();
  await page.route(redirect_uri + "*", (route) =>
    route.fulfill({ body: "Authorized" }),
  );
  await page.goto(
    "/authorize?" +
      new URLSearchParams({
        client_id,
        redirect_uri,
        response_type: "code",
        scope: "instagram:read instagram:publish",
        code_challenge: digest(verifier),
        code_challenge_method: "S256",
      }),
  );
  await page.getByText("Allow for one hour").click();
  await page.waitForURL(redirect_uri + "*");
  const code = new URL(page.url()).searchParams.get("code")!;
  const { access_token } = await (
    await request.post("/api/oauth/token", {
      form: {
        code,
        client_id,
        redirect_uri,
        grant_type: "authorization_code",
        code_verifier: verifier,
      },
    })
  ).json();
  expect(access_token).toBeTruthy();
  async function call(name: string, args: object) {
    const response = await request.post("/api/mcp", {
      headers: {
        Authorization: "Bearer " + access_token,
        Accept: "application/json, text/event-stream",
      },
      data: {
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name, arguments: args },
      },
    });
    const body = await response.text();
    const rpc = JSON.parse(
      body
        .split("\n")
        .find((line) => line.startsWith("data:"))
        ?.slice(5) || body,
    );
    return JSON.parse(rpc.result.content[0].text);
  }
  const { accounts } = await call("list_accounts", {});
  expect(accounts).toHaveLength(2);
  const { approval_url } = await call("prepare_photo", {
    account_id: accounts[0].id,
    image_url: "https://cdn.example.org/item.jpg",
  });
  await page.goto(approval_url);
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(async () => {
    await page.getByText("Refresh", { exact: true }).click();
    await expect(page.getByText("SUCCEEDED")).toBeVisible({ timeout: 800 });
  }).toPass({ timeout: 25000 });
});
