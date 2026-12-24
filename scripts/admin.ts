import { createInterface } from "node:readline/promises";
import { z } from "zod";
import { register, pool } from "../server/services/auth.ts";
import { sql } from "../server/services/db.ts";
import { opaque } from "../server/services/security.ts";
const cli = createInterface({ input: process.stdin, output: process.stdout });
try {
  const email = z
    .email()
    .parse((await cli.question("Admin email: ")).trim().toLowerCase());
  const password = opaque();
  await register(email, password, true);
  console.log("Save this password now:", password);
} finally {
  cli.close();
  await sql.end();
  await pool.end();
}
