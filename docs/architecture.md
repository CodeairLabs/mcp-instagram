# Architecture

Nuxt UI renders the client dashboard. Nitro authenticates browser sessions and bearer grants separately. Both paths call shared services. Each linked account belongs to a member. A composite foreign key prevents an action from targeting an account owned by someone else. The admin view exposes membership and aggregate health.

A conditional update locks an unexpired pending action. Approval, the pg-boss insertion and transition to QUEUED use the same PostgreSQL transaction. A trigger records each transition. The worker claims only QUEUED rows, with a partial unique index limiting each account to one PROCESSING row. Concurrent claims can retry with backoff.

The execute queue handles all mutations and polls media containers inline. Refresh, maintenance and webhook queues handle token renewal, expiry, cleanup and delivery receipts. Outbound Graph calls for a linked account share a database budget of 60 calls per minute. Platform quotas also apply. The worker marks interrupted operations UNKNOWN after eleven minutes. It never automatically republishes an uncertain result.

Media URLs are checked for HTTPS, credentials and domain syntax. Only Meta fetches media for publication. The dashboard loads previews in the user's browser on explicit request. Review the host first. Remote media may change after approval. Use immutable URLs.

Incoming messages and comments are read on demand. Outgoing request payloads remain in the action history. Activity views currently show at most 200 recent records, with pending requests first. Meta list tools return the first page.
