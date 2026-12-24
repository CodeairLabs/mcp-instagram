import { setTimeout as wait } from "node:timers/promises";
import type { Tool } from "./tools.ts";
type Request = (
  path: string,
  data?: Record<string, unknown>,
  method?: "GET" | "POST" | "DELETE",
) => Promise<any>;
const fields = "id,caption,media_type,media_url,permalink,timestamp";
export async function read(api: Request, ig: string, name: Tool, p: any) {
  switch (name) {
    case "get_account":
      return api(ig, {
        fields: "id,username,account_type,media_count,followers_count",
      });
    case "list_media":
      return api(ig + "/media", { fields });
    case "get_media":
      return api(p.media_id, { fields });
    case "get_publishing_limit":
      return api(ig + "/content_publishing_limit", {
        fields: "config,quota_usage",
      });
    case "list_comments":
      return api(p.media_id + "/comments", {
        fields: "id,text,username,timestamp,hidden",
      });
    case "list_comment_replies":
      return api(p.comment_id + "/replies", {
        fields: "id,text,username,timestamp",
      });
    case "list_conversations":
      return api(ig + "/conversations", {
        platform: "instagram",
        fields: "id,updated_time,participants",
      });
    case "list_messages":
      return api(p.conversation_id, {
        fields: "messages{id,created_time,from,to,message}",
      });
    default:
      throw Error("Unsupported read");
  }
}
export async function execute(api: Request, ig: string, name: Tool, p: any) {
  if (name === "prepare_reply_message") {
    const history = await read(api, ig, "list_messages", p);
    const incoming = history.messages.data.find(
      (m: any) =>
        m.from?.id !== ig && m.to?.data?.some((u: any) => u.id === ig),
    );
    const age = Date.now() - Date.parse(incoming?.created_time);
    if (!(age >= 0 && age < 86400000 && /^\d+$/.test(incoming.from.id)))
      throw Error("Reply window closed");
    return api(
      ig + "/messages",
      { recipient: { id: incoming.from.id }, message: { text: p.message } },
      "POST",
    );
  }
  if (name === "prepare_reply_comment")
    return api(p.comment_id + "/replies", { message: p.message }, "POST");
  if (name === "prepare_delete_comment") return api(p.comment_id, {}, "DELETE");
  if (name === "prepare_hide_comment" || name === "prepare_unhide_comment")
    return api(p.comment_id, { hide: name === "prepare_hide_comment" }, "POST");
  async function container(data: Record<string, unknown>) {
    const { id } = await api(ig + "/media", data, "POST");
    if (!id) throw Error("Missing container");
    for (let i = 0; i < 30; i++) {
      const { status_code } = await api(id, { fields: "status_code" });
      if (status_code === "FINISHED") return id;
      if (["ERROR", "EXPIRED"].includes(status_code))
        throw Error("Container failed");
      await wait(5000);
    }
    throw Error("Container timed out");
  }
  let content;
  if (name === "prepare_carousel") {
    const children = [];
    for (const item of p.items)
      children.push(
        await container({
          is_carousel_item: true,
          ...(item.type === "IMAGE"
            ? { image_url: item.url }
            : { media_type: "VIDEO", video_url: item.url }),
        }),
      );
    content = { media_type: "CAROUSEL", children: children.join(",") };
  } else if (name === "prepare_photo") content = { image_url: p.image_url };
  else if (name === "prepare_reel")
    content = { media_type: "REELS", video_url: p.video_url };
  else throw Error("Unsupported operation");
  const creation_id = await container({ ...content, caption: p.caption });
  const { id } = await api(ig + "/media_publish", { creation_id }, "POST");
  if (!id) throw Error("Missing publication");
  const post = await api(id, { fields: "permalink" }).catch(() => null);
  return { id, permalink: post?.permalink };
}
