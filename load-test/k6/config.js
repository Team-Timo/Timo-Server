const PROFILES = {
  smoke: { vus: 1, rampUp: '1s', hold: '1m', think: [0.3, 1] },
  load: { vus: 20, rampUp: '30s', hold: '10m', think: [1, 5] },
  stress: { vus: 20, rampUp: '30s', hold: '5m', think: [1, 5] },
};

export const PROFILE_NAME = __ENV.PROFILE || 'smoke';
export const BASE_URL = (__ENV.BASE_URL || 'http://localhost:18080').replace(/\/+$/, '');

const profile = PROFILES[PROFILE_NAME];
if (!profile) {
  throw new Error(`PROFILE은 ${Object.keys(PROFILES).join(', ')} 중 하나여야 합니다.`);
}

const LOCAL_URL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const DEV_URL = /^https:\/\/dev-api\.[a-z0-9.-]+$/;
if (!LOCAL_URL.test(BASE_URL) && !DEV_URL.test(BASE_URL)) {
  throw new Error('BASE_URL은 localhost 또는 https://dev-api 로 시작하는 주소만 사용할 수 있습니다.');
}

export const VUS = PROFILE_NAME === 'stress' ? Number(__ENV.VUS || profile.vus) : profile.vus;
export const THINK_TIME = profile.think;

export const API = {
  HOME: { name: '홈 조회', kind: 'normal' },
  STATISTICS_SUMMARY: { name: '월별 통계 요약', kind: 'normal' },
  STATISTICS_CALENDAR: { name: '통계 캘린더', kind: 'normal' },
  AI_DURATION: { name: 'AI 소요시간 추천', kind: 'ai' },
  TODO_CREATE: { name: '투두 생성', kind: 'normal' },
  TODO_STATUS: { name: '투두 상태 변경', kind: 'normal' },
  TIMER_START: { name: '타이머 시작', kind: 'normal' },
  TIMER_PAUSE: { name: '타이머 일시정지', kind: 'normal' },
  TIMER_RESUME: { name: '타이머 재개', kind: 'normal' },
  TIMER_COMPLETE: { name: '타이머 완료', kind: 'ai' },
  TIMER_STOP: { name: '타이머 중단', kind: 'ai' },
};

const apiThresholds = {};
Object.values(API).forEach(({ name }) => {
  apiThresholds[`http_req_duration{name:${name}}`] = ['max>=0'];
  apiThresholds[`api_errors{name:${name}}`] = ['rate>=0'];
});

export const options = {
  scenarios: {
    users: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: profile.rampUp, target: VUS },
        { duration: profile.hold, target: VUS },
      ],
      gracefulStop: '60s',
    },
  },
  thresholds: {
    'http_req_duration{kind:normal}': [
      'p(95)<500',
      { threshold: 'p(95)<3000', abortOnFail: true, delayAbortEval: '30s' },
    ],
    'http_req_duration{kind:ai}': ['p(95)<2000'],
    api_errors: [
      'rate<0.01',
      { threshold: 'rate<0.05', abortOnFail: true, delayAbortEval: '30s' },
    ],
    ...apiThresholds,
  },
  summaryTrendStats: ['avg', 'med', 'p(95)', 'p(99)', 'max', 'count'],
  setupTimeout: '2m',
};
