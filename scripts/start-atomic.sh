#!/usr/bin/env bash
set -euo pipefail
docker run -d --name atomic-host --platform linux/amd64 \
  -p 127.0.0.1:9883:9883 \
  -e ATOMIC_PORT=9883 -e ATOMIC_DOMAIN=localhost \
  -e ATOMIC_INITIALIZE=true \
  -e ATOMIC_DATA_DIR=/atomic-storage/data \
  -e ATOMIC_CONFIG_DIR=/atomic-storage/config \
  -e ATOMIC_CACHE_DIR=/atomic-storage/cache \
  joepmeneer/atomic-server@sha256:a1007951b336700dfb79c65d03bf1b45449e1d4d4e3d3fbe94e6a75304717352
for attempt in $(seq 1 120); do
  if curl -fsS --max-time 2 http://localhost:9883/ -o /dev/null; then exit 0; fi
  sleep 1
done
exit 1
