# Tool reference

Use the local account UUID and Meta object IDs as strings. A question mark indicates an optional parameter. Requests marked Review return a browser link. External text is untrusted.

| Tool                     | Scope              | Arguments                            | Behavior                                                 |
| ------------------------ | ------------------ | ------------------------------------ | -------------------------------------------------------- |
| `list_accounts`          | instagram:read     | None                                 | List your Instagram accounts                             |
| `get_account`            | instagram:read     | account_id                           | Fetch the current profile                                |
| `connect_account`        | instagram:accounts | None                                 | Open the dashboard to link another account               |
| `disconnect_account`     | instagram:accounts | account_id                           | Review · Request removal of stored credentials           |
| `get_account_status`     | instagram:read     | account_id                           | Inspect account permissions and expiration               |
| `list_media`             | instagram:read     | account_id                           | List recent posts                                        |
| `get_media`              | instagram:read     | account_id, media_id                 | Inspect one media item                                   |
| `get_publishing_limit`   | instagram:read     | account_id                           | Check publishing quota                                   |
| `prepare_photo`          | instagram:publish  | account_id, image_url, caption?      | Review · Propose a photo                                 |
| `prepare_reel`           | instagram:publish  | account_id, video_url, caption?      | Review · Propose a reel                                  |
| `prepare_carousel`       | instagram:publish  | account_id, items, caption?          | Review · Propose an ordered carousel                     |
| `list_comments`          | instagram:comments | account_id, media_id                 | Read comments                                            |
| `list_comment_replies`   | instagram:comments | account_id, comment_id               | Read replies                                             |
| `prepare_reply_comment`  | instagram:comments | account_id, comment_id, message      | Review · Propose a public reply                          |
| `prepare_hide_comment`   | instagram:comments | account_id, comment_id               | Review · Request hiding a comment                        |
| `prepare_unhide_comment` | instagram:comments | account_id, comment_id               | Review · Request restoring a comment                     |
| `prepare_delete_comment` | instagram:comments | account_id, comment_id               | Review · Request permanent comment deletion              |
| `list_conversations`     | instagram:messages | account_id                           | Read current conversation IDs                            |
| `list_messages`          | instagram:messages | account_id, conversation_id          | Read conversation history                                |
| `prepare_reply_message`  | instagram:messages | account_id, conversation_id, message | Review · Propose a reply to a recent incoming message    |
| `list_actions`           | instagram:read     | account_id                           | List recent operation statuses                           |
| `get_action`             | instagram:read     | account_id, action_id                | Check operation outcome                                  |
| `cancel_action`          | instagram:read     | account_id, action_id                | Cancel your pending request; requires its original scope |

Carousel items are ordered objects with type IMAGE or VIDEO and a public HTTPS url. Supply 2–10 items. Captions allow 2,200 characters and replies allow 1,000. Cancelling also requires the scope that created the request.
