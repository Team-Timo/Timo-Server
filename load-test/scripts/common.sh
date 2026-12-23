#!/bin/bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT_DIR="$ROOT_DIR/.out"
TARGET="${TARGET:-local}"

case "$TARGET" in
  local)
    MYSQL_CONTAINER="timo-loadtest-mysql"
    REDIS_CONTAINER="timo-loadtest-redis"
    ;;
  dev)
    MYSQL_CONTAINER="timo-dev-mysql"
    REDIS_CONTAINER="timo-dev-redis"
    : "${DEV_SSH:?DEV_SSH에 dev 서버의 SSH 호스트를 지정하세요. 예: DEV_SSH=timo-dev}"
    ;;
  *)
    echo "TARGET은 local 또는 dev만 사용할 수 있습니다." >&2
    exit 1
    ;;
esac

run_docker() {
  if [ "$TARGET" = "dev" ]; then
    ssh "$DEV_SSH" "sudo docker $(printf '%q ' "$@")"
  else
    docker "$@"
  fi
}

run_sql() {
  run_docker exec -i "$MYSQL_CONTAINER" sh -c \
    'MYSQL_PWD="$MYSQL_PASSWORD" exec mysql --default-character-set=utf8mb4 -N -u"$MYSQL_USER" "$MYSQL_DATABASE"'
}

run_redis() {
  run_docker exec -i "$REDIS_CONTAINER" redis-cli
}

mkdir -p "$OUT_DIR"
chmod 700 "$OUT_DIR"
