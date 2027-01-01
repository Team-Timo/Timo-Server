#!/bin/bash
TARGET=local source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

ENV_FILE="$OUT_DIR/local.env"
if [ ! -f "$ENV_FILE" ]; then
  umask 077
  {
    echo "LOCAL_DB_PASSWORD=$(openssl rand -hex 16)"
    echo "LOCAL_JWT_SECRET=$(openssl rand -hex 32)"
    echo "LOCAL_CRYPTO_KEY=$(openssl rand -base64 32)"
  } > "$ENV_FILE"
fi

docker compose --env-file "$ENV_FILE" -f "$ROOT_DIR/docker-compose.local.yml" up -d --build

for _ in $(seq 1 60); do
  if curl -fs http://localhost:18080/actuator/health > /dev/null; then
    echo "로컬 테스트 서버 준비 완료: http://localhost:18080"
    exit 0
  fi
  sleep 3
done

echo "서버가 뜨지 않았습니다. docker logs timo-loadtest-app --tail 100 으로 확인하세요." >&2
exit 1
