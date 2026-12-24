import { base } from "../services/config";
import { check } from "../services/auth";
const limits = new Map<string, number>();
setInterval(() => limits.clear(), 60000).unref();
export default defineEventHandler(async (e) => {
  setResponseHeaders(e, {
    "x-frame-options": "DENY",
    "referrer-policy": "no-referrer",
    "x-content-type-options": "nosniff",
  });
  const path = getRequestURL(e).pathname;
  if (!path.startsWith("/api/")) return;
  setResponseHeader(e, "cache-control", "no-store");
  const key =
    (getRequestIP(e) || "local") +
    (path.startsWith("/api/auth/") ? "auth" : "api");
  const n = (limits.get(key) || 0) + 1;
  limits.set(key, n);
  check(n <= (key.endsWith("auth") ? 40 : 600), 429);
  if (e.method !== "GET" && e.method !== "HEAD") {
    if (
      ![
        "/api/mcp",
        "/api/oauth/token",
        "/api/oauth/register",
        "/api/webhooks",
      ].includes(path)
    )
      check(getHeader(e, "origin") === base, 403);
    check(Number(getHeader(e, "content-length")) <= 262144, 413);
  }
});
