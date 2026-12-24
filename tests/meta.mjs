import { setupServer } from "msw/node";
import { http, HttpResponse } from "msw";
if (!process.env.DATABASE_URL?.endsWith("_test"))
  throw Error("Expected test database");
const api = setupServer(
  http.post(
    "https://api.instagram.com/oauth/access_token",
    async ({ request }) =>
      HttpResponse.json({
        access_token: String((await request.formData()).get("code")),
        permissions: [
          "instagram_business_basic",
          "instagram_business_content_publish",
        ],
      }),
  ),
  http.get("https://graph.instagram.com/access_token", ({ request }) =>
    HttpResponse.json({
      access_token: new URL(request.url).searchParams.get("access_token"),
      expires_in: 5000000,
    }),
  ),
  http.get("https://graph.instagram.com/:version/me", ({ request }) => {
    const id = request.headers.get("authorization").split(" ")[1];
    return HttpResponse.json({
      user_id: id,
      username: "studio" + id,
      account_type: "BUSINESS",
    });
  }),
  http.post("https://graph.instagram.com/:version/:id/media", () =>
    HttpResponse.json({ id: "100" }),
  ),
  http.get("https://graph.instagram.com/:version/100", () =>
    HttpResponse.json({ status_code: "FINISHED" }),
  ),
  http.post("https://graph.instagram.com/:version/:id/media_publish", () =>
    HttpResponse.json({ id: "101" }),
  ),
  http.get("https://graph.instagram.com/:version/101", () =>
    HttpResponse.json({ permalink: "https://www.instagram.com/p/test/" }),
  ),
);
api.listen({
  onUnhandledRequest(request, print) {
    if (new URL(request.url).hostname.endsWith("instagram.com")) print.error();
  },
});
