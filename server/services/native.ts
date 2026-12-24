import {
  createMcpHandler as transport,
  McpServer,
} from "@modelcontextprotocol/server";
// Native SDK transport for installations without the Vercel adapter.
export function createMcpHandler(register: (server: McpServer) => void) {
  const factory = () => {
    const server = new McpServer({ name: "mcp-instagram", version: "0.1.0" });
    register(server);
    return server;
  };
  return transport(factory, { legacy: "stateless" }).fetch;
}
