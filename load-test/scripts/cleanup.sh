#!/bin/bash
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

USER_IDS=$(run_sql <<< "SELECT id FROM users WHERE provider = 'GOOGLE' AND provider_id LIKE 'loadtest-%' AND email LIKE '%@loadtest.invalid';")

if [ -n "$USER_IDS" ]; then
  echo "$USER_IDS" | sed 's/^/DEL ai:history:version:/' | run_redis > /dev/null
fi

run_redis <<< "DEL ai:quota:rpd:global:$(date -u +%F)" > /dev/null

run_sql < "$ROOT_DIR/sql/cleanup.sql"
rm -f "$OUT_DIR/codes.json"

REMAINING=$(run_sql <<< "SELECT COUNT(*) FROM users WHERE provider_id LIKE 'loadtest-%';")
echo "[$TARGET] 테스트 계정 정리 완료 (남은 계정: $REMAINING)"
