# MCP clients

Use the HTTPS endpoint shown in Settings, typically `https://instagram.example.com/api/mcp`. The client needs Streamable HTTP, public client registration, an interactive browser and S256 PKCE. Configure explicit scopes for writes. This implementation defaults to read access and requires reauthorization after one hour.

- In Claude Code, use `claude mcp add --transport http instagram https://instagram.example.com/api/mcp` and open the MCP connection menu to sign in.
- In Codex, run `codex mcp add instagram --url https://instagram.example.com/api/mcp`, then `codex mcp login instagram`.
- In ChatGPT workspaces with custom MCP app support, add the public endpoint as an OAuth app and authorize it. Workspace policy and client support for public OAuth clients can affect availability.

Verify the registered redirect origin and requested scopes on the consent screen. Start with `list_accounts`. Supply the returned local UUID when calling other tools. Always open the returned approval URL and inspect the target account and full payload. Client interoperability remains to be verified.

The project's separate [Nuxt documentation MCP](https://nuxt.com/docs/4.x/guide/ai/mcp) configuration is for development. It is independent of Instagram credentials.
