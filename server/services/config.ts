import { z } from "zod";
import pino from "pino";
const required = z.string().min(1),
  key = z.string().regex(/^[a-f0-9]{64}$/i);
export const env = z
  .object({
    APP_URL: z.url(),
    BETTER_AUTH_URL: z.url(),
    BETTER_AUTH_SECRET: z.string().min(32),
    TOKEN_ENCRYPTION_KEY: key,
    TOKEN_PREVIOUS_KEYS: z
      .string()
      .default("")
      .transform((s) => (s ? s.split(",").map((k) => key.parse(k)) : [])),
    INSTAGRAM_APP_ID: z.string().default(""),
    INSTAGRAM_APP_SECRET: z.string().default(""),
    INSTAGRAM_WEBHOOK_VERIFY_TOKEN: required,
    INSTAGRAM_REDIRECT_URI: z.url(),
    INSTAGRAM_API_VERSION: z.string().regex(/^v\d+\.\d+$/),
    APPROVAL_TTL_SECONDS: z.coerce.number().int().positive().default(900),
    WORKER_CONCURRENCY: z.coerce.number().int().min(1).max(32).default(3),
    DATABASE_URL: z.url(),
    LOG_LEVEL: z.string().default("info"),
  })
  .parse(process.env);
export const base = env.APP_URL;
if (
  new URL(base).origin !== base ||
  (!base.startsWith("https://") && !/^http:\/\/localhost(:\d+)?$/.test(base)) ||
  env.BETTER_AUTH_URL !== base ||
  env.INSTAGRAM_REDIRECT_URI !== base + "/api/instagram/callback"
)
  throw Error("Invalid public origin or callback");
export const instagramEnabled = Boolean(
  env.INSTAGRAM_APP_ID && env.INSTAGRAM_APP_SECRET,
);
if (
  !instagramEnabled &&
  (new URL(base).hostname !== "localhost" ||
    env.INSTAGRAM_APP_ID ||
    env.INSTAGRAM_APP_SECRET)
)
  throw Error(
    "Set both INSTAGRAM_APP_ID and INSTAGRAM_APP_SECRET. Only localhost supports starting without Meta credentials.",
  );
export const log = pino({
  level: env.LOG_LEVEL,
  redact: ["token", "password", "authorization", "*.access_token"],
});
