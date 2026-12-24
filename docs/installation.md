# Installation

Use Node 24 and pnpm 10.28.1 for source development. Docker deployments need Compose v2 with support for service health dependencies.

1. Copy `.env.example` to `.env` and restrict it with `chmod 600 .env`.
2. Run `openssl rand -hex 32` separately for each of POSTGRES_PASSWORD, BETTER_AUTH_SECRET, TOKEN_ENCRYPTION_KEY and INSTAGRAM_WEBHOOK_VERIFY_TOKEN. Use simple alphanumeric database names and users. Compose constructs DATABASE_URL for all application containers. Local Node processes require that variable explicitly.
3. Set APP_URL and BETTER_AUTH_URL to the same origin without a trailing slash. Use HTTPS except for localhost development. Update INSTAGRAM_REDIRECT_URI to match the callback path. Fill in the Instagram app credentials.
4. Run `docker compose up -d --build`. The migration service exits after creating Better Auth tables and applying Drizzle SQL. Inspect `docker compose logs migrate` before troubleshooting startup.
5. Run `docker compose exec app pnpm admin:create` once. Save the generated password immediately. The command refuses to create a second administrator.
6. Verify `curl -fsS http://localhost:3000/api/health` and the worker heartbeat in Administration.

Use `docker compose down` to stop without deleting the database volume.

Local setup without Meta is supported on localhost. Leave both INSTAGRAM_APP_ID and INSTAGRAM_APP_SECRET empty. Generate the authentication, encryption and webhook secrets as above. The dashboard and worker can start, and Instagram connections and webhooks remain disabled. Set both Meta credentials and run `docker compose up -d` to enable them. Migrations require only DATABASE_URL.
