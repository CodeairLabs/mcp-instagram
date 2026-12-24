import { test } from "node:test";
import assert from "node:assert/strict";
import { createMcpHandler } from "../server/services/native.ts";
import { registerTools } from "../server/services/registry.ts";
import { scopes } from "../server/services/tools.ts";
async function rpc(granted: string[], method: string, params: object) {
  const handler = createMcpHandler((server) =>
    registerTools(server, granted, async (name) => ({ name })),
  );
  const response = await handler(
    new Request("https://localhost/api/mcp", {
      method: "POST",
      headers: {
        accept: "application/json, text/event-stream",
        "content-type": "application/json",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    }),
  );
  assert.equal(response.status, 200);
  const body = await response.text();
  return JSON.parse(
    body
      .split("\n")
      .find((line) => line.startsWith("data:"))
      ?.slice(5) || body,
  );
}
test("Streamable HTTP discovers exactly the scoped tools", async () => {
  const all = await rpc(scopes, "tools/list", {});
  assert.equal(all.result.tools.length, 23);
  const restricted = await rpc(["instagram:messages"], "tools/list", {});
  assert.deepEqual(restricted.result.tools.map((t: any) => t.name).sort(), [
    "list_conversations",
    "list_messages",
    "prepare_reply_message",
  ]);
});
test("HTTP tool dispatch validates inputs and excludes approvals", async () => {
  const call = (name: string) =>
    rpc(scopes, "tools/call", { name, arguments: {} });
  assert.equal(
    JSON.parse((await call("list_accounts")).result.content[0].text).name,
    "list_accounts",
  );
  for (const name of ["prepare_photo", "approve_action"]) {
    const result = await call(name);
    assert.ok(result.error || result.result.isError);
  }
});
