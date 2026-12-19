#!/bin/bash
set -e

GREEN='\033[0;32m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m'

log_info()    { echo -e "${BLUE}[INFO]${NC} $1"; }
log_success() { echo -e "${GREEN}[SUCCESS]${NC} $1"; }
log_error()   { echo -e "${RED}[ERROR]${NC} $1"; }

cd ~/timo-dev

COMPOSE_FILE="docker-compose.dev.yml"
DOCKER_COMPOSE="sudo docker compose -f $COMPOSE_FILE"
CONTAINER_NAME="timo-dev-app"

###############################################################################
# 1. 최신 이미지 pull
###############################################################################

log_info "[1/3] 최신 이미지 pull..."
$DOCKER_COMPOSE pull app

###############################################################################
# 2. MySQL·Redis 기동 후 앱 재생성
###############################################################################

log_info "[2/3] 컨테이너 기동..."
$DOCKER_COMPOSE up -d

###############################################################################
# 3. Health Check
###############################################################################

log_info "[3/3] Health check 대기 중..."

HEALTH_CHECK_TIMEOUT=240
HEALTH_CHECK_INTERVAL=5
ELAPSED=0

while [ $ELAPSED -lt $HEALTH_CHECK_TIMEOUT ]; do
    HEALTH_STATUS=$(sudo docker inspect --format='{{.State.Health.Status}}' "$CONTAINER_NAME" 2>/dev/null || echo "unknown")

    if [ "$HEALTH_STATUS" == "healthy" ]; then
        log_success "$CONTAINER_NAME healthy (${ELAPSED}s)"
        break
    fi

    log_info "상태: $HEALTH_STATUS (${ELAPSED}s / ${HEALTH_CHECK_TIMEOUT}s)"
    sleep $HEALTH_CHECK_INTERVAL
    ELAPSED=$((ELAPSED + HEALTH_CHECK_INTERVAL))
done

if [ "$HEALTH_STATUS" != "healthy" ]; then
    log_error "$CONTAINER_NAME 헬스체크 실패."
    log_error "로그 확인: sudo docker logs $CONTAINER_NAME --tail 100"
    exit 1
fi

sudo docker image prune -f > /dev/null

log_success "dev 배포 완료"
