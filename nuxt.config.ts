export default defineNuxtConfig({
  compatibilityDate: "2026-01-01",
  ssr: false,
  alias:
    process.env.MCP_TRANSPORT === "sdk"
      ? {
          "mcp-handler": new URL("./server/services/native.ts", import.meta.url)
            .pathname,
        }
      : {},
  modules: ["@nuxt/ui", "@vueuse/nuxt", "@nuxt/eslint"],
  css: ["~/style.css"],
  devtools: { enabled: false },
  ui: { fonts: false },
  nitro: {
    handlers: [
      "/.well-known/oauth-authorization-server",
      "/.well-known/oauth-protected-resource",
      "/.well-known/oauth-protected-resource/api/mcp",
    ].map((route) => ({ route, handler: "~~/server/services/discovery.ts" })),
  },
});
