import { z } from "zod";
const account = { account_id: z.uuid() },
  id = z.string().regex(/^\d{1,40}$/),
  media = { ...account, media_id: id },
  comment = { ...account, comment_id: id },
  conversation = {
    ...account,
    conversation_id: z.string().regex(/^[\w=:-]{1,512}$/),
  },
  action = { ...account, action_id: z.uuid() };
const url = z
  .url({ protocol: /^https$/, hostname: z.regexes.domain })
  .refine((value) => {
    const u = new URL(value);
    return (
      !u.username &&
      !u.password &&
      !u.port &&
      !u.hash &&
      !/\.(local|internal|localhost|test|invalid)$/.test(u.hostname) &&
      value.length <= 2048
    );
  });
const caption = z.string().max(2200).optional(),
  message = z.string().trim().min(1).max(1000);
function tool(
  scope: string,
  args: z.ZodRawShape,
  description: string,
  write = false,
) {
  return {
    scope: "instagram:" + scope,
    schema: z.strictObject(args),
    description,
    write,
  };
}
export const tools = {
  list_accounts: tool("read", {}, "List your Instagram accounts"),
  get_account: tool("read", account, "Fetch the current profile"),
  connect_account: tool(
    "accounts",
    {},
    "Open the dashboard to link another account",
  ),
  disconnect_account: tool(
    "accounts",
    account,
    "Request removal of stored credentials",
    true,
  ),
  get_account_status: tool(
    "read",
    account,
    "Inspect account permissions and expiration",
  ),
  list_media: tool("read", account, "List recent posts"),
  get_media: tool("read", media, "Inspect one media item"),
  get_publishing_limit: tool("read", account, "Check publishing quota"),
  prepare_photo: tool(
    "publish",
    { ...account, image_url: url, caption },
    "Propose a photo",
    true,
  ),
  prepare_reel: tool(
    "publish",
    { ...account, video_url: url, caption },
    "Propose a reel",
    true,
  ),
  prepare_carousel: tool(
    "publish",
    {
      ...account,
      items: z
        .array(z.object({ type: z.enum(["IMAGE", "VIDEO"]), url }))
        .min(2)
        .max(10),
      caption,
    },
    "Propose an ordered carousel",
    true,
  ),
  list_comments: tool("comments", media, "Read comments"),
  list_comment_replies: tool("comments", comment, "Read replies"),
  prepare_reply_comment: tool(
    "comments",
    { ...comment, message },
    "Propose a public reply",
    true,
  ),
  prepare_hide_comment: tool(
    "comments",
    comment,
    "Request hiding a comment",
    true,
  ),
  prepare_unhide_comment: tool(
    "comments",
    comment,
    "Request restoring a comment",
    true,
  ),
  prepare_delete_comment: tool(
    "comments",
    comment,
    "Request permanent comment deletion",
    true,
  ),
  list_conversations: tool(
    "messages",
    account,
    "Read current conversation IDs",
  ),
  list_messages: tool("messages", conversation, "Read conversation history"),
  prepare_reply_message: tool(
    "messages",
    { ...conversation, message },
    "Propose a reply to a recent incoming message",
    true,
  ),
  list_actions: tool("read", account, "List recent operation statuses"),
  get_action: tool("read", action, "Check operation outcome"),
  cancel_action: tool(
    "read",
    action,
    "Cancel your pending request; requires its original scope",
  ),
};
export type Tool = keyof typeof tools;
export const scopes = [...new Set(Object.values(tools).map((t) => t.scope))];
export function permitted(name: Tool, granted: string[]) {
  return Object.hasOwn(tools, name) && granted.includes(tools[name].scope);
}
