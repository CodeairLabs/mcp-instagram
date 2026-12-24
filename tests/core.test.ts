import test from "node:test";
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import {
  seal,
  open,
  signed,
  opaque,
  digest,
} from "../server/services/security.ts";
import { tools, permitted } from "../server/services/tools.ts";
import { execute } from "../server/services/operations.ts";
const key = "ff".repeat(32),
  account_id = randomUUID();
test("credentials are randomized, authenticated and bound to an account", () => {
  const a = seal("secret", account_id, key);
  assert.notEqual(a, seal("secret", account_id, key));
  assert.equal(open(a, account_id, ["aa".repeat(32), key]), "secret");
  assert.throws(() => open(a, "other", [key]));
  assert.throws(() => open(a.slice(0, -5) + "Abcd=", account_id, [key]));
});
test("webhook authenticates original bytes", () => {
  const b = Buffer.from("abc"),
    sig = "sha256=" + createHmac("sha256", key).update(b).digest("hex");
  assert.ok(signed(b, sig, key));
  assert.ok(!signed(Buffer.from("abcd"), sig, key));
  assert.ok(!signed(b, "", key));
});
test("PKCE RFC 7636 vector", () => {
  assert.equal(
    digest("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"),
    "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
  );
  assert.equal(opaque().length, 43);
});
test("tool inventory, scopes and explicit accounts", () => {
  assert.equal(Object.keys(tools).length, 23);
  assert.ok(!("approve_action" in tools));
  assert.ok(!permitted("prepare_photo", ["instagram:read"]));
  for (const [name, t] of Object.entries(tools))
    if (!["list_accounts", "connect_account"].includes(name))
      assert.ok("account_id" in t.schema.shape);
});
test("media cannot target local literals, credentials or plaintext", () => {
  for (const image_url of [
    "http://example.org",
    "https://127.0.0.1",
    "https://[::1]",
    "https://x@cdn.example.org",
    "https://a.internal",
    "file:///etc/hosts",
  ])
    assert.equal(
      tools.prepare_photo.schema.safeParse({ account_id, image_url }).success,
      false,
    );
  assert.ok(
    tools.prepare_photo.schema.safeParse({
      account_id,
      image_url: "https://cdn.example.org/a.jpg",
    }).success,
  );
});
for (const name of [
  "prepare_photo",
  "prepare_reel",
  "prepare_carousel",
] as const)
  test(name, async () => {
    const paths: string[] = [];
    const result = await execute(
      async (path) => {
        paths.push(path);
        return { id: "123", status_code: "FINISHED", permalink: "url" };
      },
      "1",
      name,
      { items: [{ type: "IMAGE" }, { type: "VIDEO" }] },
    );
    assert.equal(result.id, "123");
    assert.equal(
      paths.filter((x) => x === "1/media").length,
      name === "prepare_carousel" ? 3 : 1,
    );
    assert.equal(paths.filter((x) => x === "1/media_publish").length, 1);
  });
test("ambiguous publication never repeats", async () => {
  let count = 0;
  await assert.rejects(
    execute(
      async (path) => {
        if (path.endsWith("publish")) {
          count++;
          throw Error("timeout");
        }
        return { id: "1", status_code: "FINISHED" };
      },
      "1",
      "prepare_photo",
      {},
    ),
  );
  assert.equal(count, 1);
});
test("recent inbound message determines recipient", async () => {
  for (const age of [100, 90000000]) {
    const run = execute(
      async (path, data) =>
        path === "1/messages"
          ? data
          : {
              messages: {
                data: [
                  {
                    created_time: new Date(Date.now() - age).toISOString(),
                    to: { data: [{ id: "1" }] },
                    from: { id: "2" },
                  },
                ],
              },
            },
      "1",
      "prepare_reply_message",
      { conversation_id: "x", message: "Hi" },
    );
    if (age > 86400000) await assert.rejects(run);
    else assert.deepEqual((await run).recipient, { id: "2" });
  }
});
test("moderation sends explicit hide flag", async () => {
  assert.deepEqual(
    await execute(async (_, body) => body, "1", "prepare_unhide_comment", {
      comment_id: "99",
    }),
    { hide: false },
  );
});
