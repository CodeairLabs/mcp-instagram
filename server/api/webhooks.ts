import { z } from "zod";
import { check } from "../services/auth";
import { env, instagramEnabled } from "../services/config";
import { signed, digest } from "../services/security";
import { sql, enqueue } from "../services/db";
export default defineEventHandler(async (e) => {
  check(instagramEnabled, 503);
  if (e.method === "GET") {
    const q = getQuery(e);
    check(
      q["hub.mode"] === "subscribe" &&
        q["hub.verify_token"] === env.INSTAGRAM_WEBHOOK_VERIFY_TOKEN,
      403,
    );
    return z.string().parse(q["hub.challenge"]);
  }
  check(e.method === "POST", 405);
  const raw = await readRawBody(e, false);
  check(
    raw &&
      signed(
        raw,
        getHeader(e, "x-hub-signature-256") || "",
        env.INSTAGRAM_APP_SECRET,
      ),
    403,
  );
  const hash = digest(raw.toString()),
    ids = z
      .object({ entry: z.array(z.object({ id: z.string() })) })
      .parse(JSON.parse(raw.toString()))
      .entry.map((x) => x.id);
  await sql.begin(async (tx) => {
    if (
      (
        await tx`insert into webhook_events(hash,accounts) values(${hash},${ids}) on conflict do nothing returning hash`
      ).length
    )
      check(await enqueue(tx, "webhook", { hash }), 503);
  });
  return "OK";
});
