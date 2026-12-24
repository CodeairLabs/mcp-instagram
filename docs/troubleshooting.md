# Troubleshooting

| Symptom                    | Check                                                                                         |
| -------------------------- | --------------------------------------------------------------------------------------------- |
| App never becomes healthy  | Inspect migration logs, origin consistency and required environment variables.                |
| MCP returns 401            | Inspect discovery headers through the proxy and renew the one-hour grant.                     |
| Tool missing               | Reauthorize with the required scope.                                                          |
| Approval returns 409       | Check owner, expiry and whether another session acted first.                                  |
| Publication remains queued | Check worker heartbeat, per-account serialization and pg-boss logs.                           |
| UNKNOWN                    | Verify the actual target in Instagram before preparing any replacement.                       |
| Failed Instagram login     | Verify exact callback, tester role, secret and app permissions, then restart login.           |
| No reply sent              | Verify a recent inbound message exists in the selected conversation and Meta permits a reply. |
| POST returns 413           | Check body length and proxy buffering of chunked requests.                                    |
