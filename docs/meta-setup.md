# Instagram Login

Use the [Meta Instagram API collection](https://www.postman.com/meta/instagram/documentation/6yqw8pt/instagram-api) and [Graph API version schedule](https://developers.facebook.com/docs/graph-api/changelog/versions). This project targets v26.0.

Create an Instagram API with Instagram Login integration in the developer console. Register the exact HTTPS callback at `/api/instagram/callback`. Configure the Instagram app ID and secret. Add a Business or Creator test account and accept its tester invitation. Request these permissions.

- `instagram_business_basic` for identity and media
- `instagram_business_content_publish` for publishing
- `instagram_business_manage_comments` for moderation
- `instagram_business_manage_messages` for conversations

Set the webhook callback to `/api/webhooks` and enter the same verification token as in the environment. Configure subscriptions in Meta. The receiver verifies signatures and records deduplicated delivery metadata. It does not maintain a local inbox.

Before external use, complete the required review for the intended accounts. In an isolated test account, verify login, profile and quota reads, then review and approve a test photo, carousel and reel individually. Confirm permalinks in Instagram. Test reversible moderation and a reply in a recent conversation with a consenting tester. Revoke the connection and verify access stops. Keep live credentials outside CI.
