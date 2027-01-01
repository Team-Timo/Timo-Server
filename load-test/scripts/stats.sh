#!/bin/bash
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

FILE="$OUT_DIR/stats-$TARGET-$(date +%Y%m%d-%H%M%S).csv"
echo "time,container,cpu,memory" | tee "$FILE"

while true; do
  NOW=$(date +%H:%M:%S)
  run_docker stats --no-stream --format '{{.Name}},{{.CPUPerc}},{{.MemUsage}}' | sed "s/^/$NOW,/" | tee -a "$FILE" \
    || echo "$NOW,수집 실패,," | tee -a "$FILE"
  sleep 5
done
