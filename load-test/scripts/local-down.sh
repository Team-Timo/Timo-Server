#!/bin/bash
TARGET=local source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

docker compose --env-file "$OUT_DIR/local.env" -f "$ROOT_DIR/docker-compose.local.yml" down -v
rm -f "$OUT_DIR/local.env" "$OUT_DIR/codes.json"
