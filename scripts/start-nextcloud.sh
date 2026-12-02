#!/usr/bin/env bash
set -euo pipefail
image="${NEXTCLOUD_IMAGE:-nextcloud:33-apache}"
docker run -d --name nextcloud -p 127.0.0.1:8080:80 \
  -e SQLITE_DATABASE=nextcloud -e NEXTCLOUD_ADMIN_USER=admin \
  -e NEXTCLOUD_ADMIN_PASSWORD=local-nextcloud-test \
  -e NEXTCLOUD_TRUSTED_DOMAINS=127.0.0.1 "$image"
for retry in {1..120}; do
  if curl -fsS http://127.0.0.1:8080/status.php | grep -q '"installed":true'; then exit 0; fi
  sleep 2
done
exit 1
