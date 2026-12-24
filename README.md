# MCP Instagram

Self-hosted Instagram management for teams. Each user connects professional accounts through Instagram Login. MCP clients can inspect content and request changes. The account owner reviews each proposed change in the browser.

**Pre-release.** The offline development environment could not resolve the full dependency graph. A lockfile, a clean installation, PostgreSQL integration checks, browser tests and verification against a Meta test account are still required before release. Local checks used the optional native SDK transport. The default Vercel adapter still needs validation.

## Quick start

Install Docker Compose and [configure a Meta app](docs/meta-setup.md).

```sh
cp .env.example .env
# Fill in .env following docs/installation.md
docker compose up -d --build
docker compose exec app pnpm admin:create
docker compose ps
```

Open [the dashboard](http://localhost:3000), sign in with the generated password and select **Connect Instagram**. Invite users from Administration. Set up an [MCP client](docs/clients.md) with the endpoint shown in Settings. A review link requires a session belonging to the account owner. A request expires after 15 minutes by default.

## Operator guide

- [Installation](docs/installation.md) and [production deployment](docs/deployment.md)
- [Authentication](docs/authentication.md) and [23 tools](docs/mcp-tools.md)
- [Architecture](docs/architecture.md) and [backups](docs/backup.md)
- [Troubleshooting](docs/troubleshooting.md) and [security reporting](SECURITY.md)
- [Development](CONTRIBUTING.md) and [MIT license](LICENSE)

The app and worker share a Node 24 image. PostgreSQL holds business records and the pg-boss queue. No Redis or hosted Vercel service is required.
