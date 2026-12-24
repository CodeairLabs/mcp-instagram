# Authentication and authorization

Better Auth manages email/password identities and sessions. Only the CLI and the invitation redemption service invoke registration. An administrator shares a single-use invitation privately. Invitations expire after 24 hours and bind to one email address. Blocking a user removes grants and sessions and cancels outstanding requests.

The application implements the MCP authorization code flow on top of Better Auth sessions. Discover `/.well-known/oauth-protected-resource/api/mcp` and `/.well-known/oauth-authorization-server`. Public clients register exact HTTPS or loopback redirect URIs at `/api/oauth/register`, request S256 PKCE at `/authorize`, and exchange the one-use code at `/api/oauth/token`. Codes expire in 90 seconds. Bearer tokens expire after one hour. Reauthorize after expiration. Revoke a client in Settings.

Instagram Login uses a separate owner-bound state valid for ten minutes. Credentials are encrypted with AES-256-GCM using the local account UUID as authenticated data. The application stores digests of bearer tokens, invitation secrets and OAuth states.

For rotation, move the current 64-character hexadecimal key into TOKEN_PREVIOUS_KEYS (comma-separated), generate a fresh TOKEN_ENCRYPTION_KEY and recreate both services together. Reconnect all active accounts or wait for successful refresh of each credential before retiring old keys. Retain the corresponding keys for historical backups.
