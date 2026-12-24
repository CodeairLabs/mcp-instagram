import { auth, check } from "../../services/auth";
export default defineEventHandler((event) => {
  check(
    [
      "/api/auth/sign-in/email",
      "/api/auth/sign-out",
      "/api/auth/list-sessions",
      "/api/auth/revoke-session",
      "/api/auth/get-session",
    ].includes(getRequestURL(event).pathname),
    404,
  );
  return auth.handler(toWebRequest(event));
});
