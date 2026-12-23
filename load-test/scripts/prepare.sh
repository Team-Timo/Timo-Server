#!/bin/bash
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

CODE_TTL_SECONDS=600

"$ROOT_DIR/scripts/cleanup.sh"
run_sql < "$ROOT_DIR/sql/seed.sql"

USER_IDS=$(run_sql <<< "SELECT id FROM users WHERE provider_id LIKE 'loadtest-%' ORDER BY id;")

umask 077
CODES=()
COMMANDS=""
for USER_ID in $USER_IDS; do
  CODE=$(uuidgen | tr '[:upper:]' '[:lower:]')
  CODES+=("\"$CODE\"")
  COMMANDS+="SET auth:code:$CODE $USER_ID:true EX $CODE_TTL_SECONDS"$'\n'
done

SAVED=$(printf '%s' "$COMMANDS" | run_redis | grep -c '^OK' || true)

if [ "$SAVED" -ne "${#CODES[@]}" ]; then
  echo "로그인 코드 저장에 실패했습니다. 저장: $SAVED / ${#CODES[@]}" >&2
  exit 1
fi

(IFS=,; printf '[%s]' "${CODES[*]}") > "$OUT_DIR/codes.json"
echo "[$TARGET] 계정 ${#CODES[@]}개와 로그인 코드 준비 완료 (10분 안에 테스트를 시작하세요)"
