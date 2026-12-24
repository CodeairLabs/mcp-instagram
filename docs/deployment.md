# Deployment

Terminate TLS at a trusted proxy forwarding the public Host, Origin and protocol. Preserve Authorization and WWW-Authenticate. Disable buffering for Streamable HTTP. Limit bodies to 256 KiB and forward a Content-Length for POST requests. Strip callback query strings, cookies and bearer tokens from access logs. Apply per-client rate limits at the edge because the app may see one proxy IP.

Expose only the proxy. The app binds to host loopback on port 3000. PostgreSQL stays on the Compose network. Protect the Docker host and restrict database and environment access. Check `docker compose ps`, the worker heartbeat and queue depth after deployment.

Before upgrades, back up PostgreSQL and encryption keys. Review migrations, stop app and worker, then run `docker compose up -d --build`. Version tags matching vMAJOR.MINOR.PATCH trigger the GHCR workflow after validation. Verify a clean build and pinned lockfile before tagging.
