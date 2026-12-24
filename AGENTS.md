# Development

Keep code and documentation in English. Follow CONTRIBUTING.md for checks. Use the Nuxt documentation MCP server configured in this project for framework questions when available.

Keep tool schemas in server/services/tools.ts. Enforce ownership in services and scopes in the registry. Never add an MCP approval path. Preserve the transaction spanning approval and enqueue. Avoid logging Meta responses, authorization codes, tokens or message contents. Use a disposable database for integration tests.
