import { z } from "zod";
import { member } from "../../services/auth";
import { callback } from "../../services/instagram";
export default defineEventHandler(async (e) => {
  const { owner } = await member(e),
    { state, code } = z
      .object({ state: z.string(), code: z.string() })
      .parse(getQuery(e));
  try {
    await callback(owner, state, code);
  } catch {
    throw createError({
      statusCode: 400,
      statusMessage: "Instagram connection failed",
    });
  }
  return sendRedirect(e, "/accounts");
});
