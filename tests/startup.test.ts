import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import pg from "pg";
import { getMigrations } from "better-auth/db/migration";
import { authModels } from "../server/services/auth-models.ts";

test("migration plans the tables referenced by application SQL without Meta credentials", async () => {
  const pool = new pg.Pool();
  const client = { query: async () => ({ rows: [] }), release() {} };
  Object.assign(pool, { connect: async () => client });
  try {
    const migration = await getMigrations({
      database: pool,
      ...authModels,
      logger: { disabled: true },
    });
    const sql = await migration.compileMigrations();
    for (const name of ["users", "sessions", "accounts", "verifications"])
      assert.ok(sql.includes('create table "' + name + '"'));
  } finally {
    await pool.end();
  }
});
test("only localhost accepts an unconfigured Instagram connection", () => {
  function config(origin: string, id = "", secret = "") {
    return spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        "import {instagramEnabled} from './server/services/config.ts'; console.log(instagramEnabled)",
      ],
      {
        encoding: "utf8",
        env: {
          APP_URL: origin,
          BETTER_AUTH_URL: origin,
          DATABASE_URL: "postgres://localhost/example",
          BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
          TOKEN_ENCRYPTION_KEY: randomBytes(32).toString("hex"),
          INSTAGRAM_APP_ID: id,
          INSTAGRAM_APP_SECRET: secret,
          INSTAGRAM_WEBHOOK_VERIFY_TOKEN: "test",
          INSTAGRAM_REDIRECT_URI: origin + "/api/instagram/callback",
          INSTAGRAM_API_VERSION: "v26.0",
        },
      },
    );
  }
  assert.equal(config("http://localhost:3000").stdout.trim(), "false");
  assert.equal(config("http://localhost:3000", "partial").status, 1);
  assert.equal(config("https://example.org").status, 1);
  assert.equal(
    config("https://example.org", "test", "test").stdout.trim(),
    "true",
  );
});
