import exec from 'k6/execution';
import { API, BASE_URL, PROFILE_NAME, VUS } from './config.js';
import { issueTokens } from './api.js';
import { timerScenario, todoScenario, viewScenario } from './scenarios.js';

export { options } from './config.js';

const codes = JSON.parse(open('../.out/codes.json'));

export function setup() {
  if (codes.length < VUS) {
    throw new Error(`계정이 부족합니다. 필요: ${VUS}, 준비: ${codes.length}`);
  }
  return { tokens: issueTokens(codes.slice(0, VUS)) };
}

export default function ({ tokens }) {
  const token = tokens[exec.vu.idInTest - 1];
  if (PROFILE_NAME === 'smoke') {
    viewScenario(token);
    todoScenario(token);
    timerScenario(token, exec.vu.iterationInInstance % 2 === 0);
    return;
  }
  const pick = Math.random();
  if (pick < 0.5) {
    viewScenario(token);
  } else if (pick < 0.8) {
    todoScenario(token);
  } else {
    timerScenario(token, Math.random() < 0.8);
  }
}

function valuesOf(data, key) {
  const metric = data.metrics[key];
  return metric ? metric.values : {};
}

function milliseconds(value) {
  return value === undefined || value === null ? '-' : `${Math.round(value)}`;
}

export function handleSummary(data) {
  const lines = [
    '',
    `[${PROFILE_NAME}] ${VUS}명 ${BASE_URL}`,
    '',
    '| API | 요청 수 | 중앙값(ms) | p95(ms) | p99(ms) | 에러율 |',
    '|---|---|---|---|---|---|',
  ];
  Object.values(API).forEach(({ name }) => {
    const duration = valuesOf(data, `http_req_duration{name:${name}}`);
    const errors = valuesOf(data, `api_errors{name:${name}}`);
    lines.push(`| ${name} | ${duration.count || 0} | ${milliseconds(duration.med)} | ${milliseconds(duration['p(95)'])} `
      + `| ${milliseconds(duration['p(99)'])} | ${((errors.rate || 0) * 100).toFixed(2)}% |`);
  });
  lines.push('');
  const checks = [
    ['일반 API p95', 'http_req_duration{kind:normal}', 'p(95)', 500],
    ['AI 대기 API p95', 'http_req_duration{kind:ai}', 'p(95)', 2000],
  ];
  checks.forEach(([label, key, stat, limit]) => {
    const value = valuesOf(data, key)[stat];
    lines.push(`${label}: ${milliseconds(value)}ms / 기준 ${limit}ms ${value < limit ? '통과' : '실패'}`);
  });
  const errorRate = valuesOf(data, 'api_errors').rate;
  lines.push(`에러율: ${errorRate === undefined ? '-' : (errorRate * 100).toFixed(2)}% / 기준 1% ${errorRate < 0.01 ? '통과' : '실패'}`);
  lines.push(`전체 처리량: 초당 ${(valuesOf(data, 'http_reqs').rate || 0).toFixed(1)}건`, '');

  const file = `load-test/.out/result-${PROFILE_NAME}-${VUS}-${new Date().toISOString().replace(/[:.]/g, '-')}`;
  const report = lines.join('\n');
  return {
    stdout: report,
    [`${file}.md`]: report,
    [`${file}.json`]: JSON.stringify({ metrics: data.metrics, state: data.state }, null, 2),
  };
}
