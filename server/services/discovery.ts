import { metadata, resource } from "../services/oauth";
import { scopes } from "../services/tools";
import { defineEventHandler, getRequestURL } from "h3";
export default defineEventHandler((e) => {
  const path = getRequestURL(e).pathname;
  if (path === "/.well-known/oauth-authorization-server") return metadata;
  if (
    [
      "/.well-known/oauth-protected-resource",
      "/.well-known/oauth-protected-resource/api/mcp",
    ].includes(path)
  )
    return {
      resource,
      authorization_servers: [metadata.issuer],
      scopes_supported: scopes,
    };
});
