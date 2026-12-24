# Backup and recovery

Store encrypted backups and the corresponding key material separately. A database dump contains private requests and active sessions.

```sh
umask 077
docker compose exec -T postgres sh -c 'pg_dump -Fc -U "$POSTGRES_USER" "$POSTGRES_DB"' > instagram.dump
```

Restore into a new isolated volume with matching database settings. Start only PostgreSQL. Wait until it is healthy.

```sh
docker compose up -d postgres
docker compose exec -T postgres sh -c 'pg_restore --exit-on-error --no-owner -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < instagram.dump
```

Keep workers offline. Reconcile queued and processing actions with Instagram before restarting. A restored queue may contain requests already executed since the snapshot. Mark uncertain entries UNKNOWN and invalidate old grants and sessions before allowing access. Restore encryption keys and rehearse recovery regularly.
