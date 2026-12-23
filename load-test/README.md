# 부하테스트

k6로 조회·투두·타이머 시나리오를 실행한다. 로컬과 dev에서만 사용하며, 스크립트는 `localhost`와 `https://dev-api.`로 시작하는 주소가 아니면 실행을 거부한다.

## 준비물

- k6, Docker
- dev에서 실행할 때: dev 서버 SSH 접속 권한

## 로컬에서 실행

전용 MySQL·Redis·앱·Gemini 모킹 서버를 따로 띄운다. 기존 로컬 DB와 `.env`는 사용하지 않는다.

```bash
load-test/scripts/local-up.sh
```

```bash
load-test/scripts/prepare.sh
```

```bash
k6 run load-test/k6/main.js
```

끝나면 컨테이너와 데이터를 지운다.

```bash
load-test/scripts/local-down.sh
```

## dev에서 실행

dev에 부하를 보내기 전에 팀에 시간을 알리고 develop 머지를 멈춘다. develop에 머지하면 dev가 자동 배포되어 앱이 재시작된다.

### 1. 모킹 서버와 설정

1. `load-test/mock`과 `load-test/docker-compose.mock.yml`을 dev 서버로 복사하고 `sudo docker compose -f docker-compose.mock.yml up -d`로 띄운다.
2. dev 서버의 `.env`를 백업한 뒤 아래 값을 바꾸고 앱 컨테이너를 다시 만든다.

| 변수 | 테스트 값 |
| --- | --- |
| `GEMINI_BASE_URL` | `http://gemini-mock:8090` |
| `GEMINI_API_KEY` | 아무 문자열 |
| `AI_USER_RPM` / `AI_GLOBAL_RPM` | `30` / `1000` |
| `AI_USER_RPD` / `AI_GLOBAL_RPD` | `1000` / `10000` |
| `AI_GLOBAL_TPM` | `1000000` |
| `SENTRY_DSN`, `MIXPANEL_TOKEN` | 빈 값 |
| `SERVER_TOMCAT_MBEANREGISTRY_ENABLED` | `true` |

### 2. 지표 확인

앱 포트를 노트북의 18080으로 연결하고 Prometheus를 띄운다. 화면은 `http://localhost:19090`이다. 로컬 테스트 서버가 떠 있으면 포트가 겹치므로 먼저 내린다.

```bash
ssh -N -L 18080:localhost:8080 <dev 서버 SSH 호스트>
```

```bash
docker compose -f load-test/monitoring/docker-compose.yml up -d
```

```bash
TARGET=dev DEV_SSH=<dev 서버 SSH 호스트> load-test/scripts/stats.sh
```

| 볼 것 | 쿼리 |
| --- | --- |
| DB 커넥션 사용 / 대기 | `hikaricp_connections_active`, `hikaricp_connections_pending` |
| 요청 스레드 | `tomcat_threads_busy_threads` |
| CPU | `system_cpu_usage`, `process_cpu_usage` |
| 힙 메모리 | `sum(jvm_memory_used_bytes{area="heap"})` |

### 3. 실행

매 실행 직전에 `prepare.sh`를 돌린다. 테스트 계정을 새로 만들고, 10분 동안 한 번만 쓸 수 있는 로그인 코드를 발급한다.

```bash
TARGET=dev DEV_SSH=<dev 서버 SSH 호스트> load-test/scripts/prepare.sh
```

```bash
k6 run -e PROFILE=smoke -e BASE_URL=<dev 주소> load-test/k6/main.js
```

| 단계 | 옵션 |
| --- | --- |
| Smoke (1명, 1분) | `-e PROFILE=smoke` |
| Load (20명, 10분) | `-e PROFILE=load` |
| Stress (20 → 50 → 100명, 각 5분) | `-e PROFILE=stress -e VUS=20`, `50`, `100`으로 따로 실행 |

### 4. 정리

```bash
TARGET=dev DEV_SSH=<dev 서버 SSH 호스트> load-test/scripts/cleanup.sh
```

`.env`를 백업한 값으로 되돌리고 앱 컨테이너를 다시 만든 뒤, 모킹 서버를 내린다.

## 통과 기준

- 일반 API p95 500ms 미만
- AI를 기다리는 API(추천, 타이머 완료·중단) p95 2초 미만. 모킹 응답 1.5초를 포함한다.
- 에러율 1% 미만

에러율이 5% 이상이거나 일반 API p95가 3초 이상이면 자동으로 멈춘다. 서버 재시작과 메모리 부족은 지표를 보고 직접 멈춘다.

결과는 `load-test/.out/`에 저장되며 Git에 올라가지 않는다.
