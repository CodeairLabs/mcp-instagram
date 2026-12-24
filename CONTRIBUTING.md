# Contributing

Use Node 24 and pnpm 10.28.1. Install with `pnpm install`, then run `pnpm exec nuxt prepare`, `pnpm lint`, `pnpm typecheck` and `pnpm test`. Commit the resolved lockfile when a full registry install is available.

Export environment variables as in the validation workflow. Use a disposable PostgreSQL database ending in `_test`. Run `pnpm migrate`, `pnpm integration`, `pnpm build`, `pnpm exec playwright install chromium` and `pnpm e2e`. Tests create persistent fixture data. The browser suite uses MSW to intercept Instagram in both processes. Never point it at production.

Use Semantic Versioning. Include migrations, authorization tests and documentation with behavioral changes.

For a build using the official SDK directly, set `MCP_TRANSPORT=sdk` during Nuxt preparation, type checking and build. The standard configuration loads `mcp-handler` v2.
