import http from 'k6/http';
import { Rate } from 'k6/metrics';
import { API, BASE_URL } from './config.js';

const apiErrors = new Rate('api_errors');

function send(method, path, token, body, tags) {
  return http.request(method, `${BASE_URL}${path}`, body === null ? null : JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    tags,
    timeout: '30s',
  });
}

function call(api, method, path, token, body, status, isValid = () => true) {
  const response = send(method, path, token, body, api);
  let data = null;
  if (response.status === status) {
    data = response.json('data');
  }
  const succeeded = data !== null && data !== undefined && isValid(data);
  apiErrors.add(!succeeded, api);
  if (!succeeded) {
    console.warn(`${api.name} 실패 status=${response.status} code=${errorCodeOf(response)}`);
  }
  return succeeded ? data : null;
}

function errorCodeOf(response) {
  try {
    return response.json('code') || '-';
  } catch (error) {
    return '-';
  }
}

export function issueTokens(codes) {
  const responses = [];
  for (let index = 0; index < codes.length; index += 10) {
    responses.push(...http.batch(codes.slice(index, index + 10).map((code) => ({
      method: 'POST',
      url: `${BASE_URL}/api/v1/auth/token`,
      body: JSON.stringify({ code }),
      params: { headers: { 'Content-Type': 'application/json' }, tags: { name: '준비', kind: 'setup' } },
    }))));
  }
  return responses.map((response) => {
    if (response.status !== 200) {
      throw new Error(`토큰 발급 실패 status=${response.status}. prepare.sh를 다시 실행하세요.`);
    }
    return response.json('data.accessToken');
  });
}

export const readHome = (token) => call(API.HOME, 'GET', '/api/v1/home', token, null, 200);

export const readStatisticsSummary = (token, yearMonth) =>
  call(API.STATISTICS_SUMMARY, 'GET', `/api/v1/statistics/summary?yearMonth=${yearMonth}`, token, null, 200);

export const readStatisticsCalendar = (token, yearMonth) =>
  call(API.STATISTICS_CALENDAR, 'GET', `/api/v1/statistics/calendar?yearMonth=${yearMonth}`, token, null, 200);

export const recommendDuration = (token, title) =>
  call(API.AI_DURATION, 'POST', '/api/v1/ai/duration', token, { title }, 200, (data) => data.recommendedMinutes > 0);

export const createTodo = (token, title, date) =>
  call(API.TODO_CREATE, 'POST', '/api/v1/todos', token, { title, date, duration: '30:00', repeatType: 'NONE' }, 201);

export const completeTodo = (token, todoId, date) =>
  call(API.TODO_STATUS, 'PATCH', `/api/v1/todos/${todoId}/status`, token, { isCompleted: true, date }, 200,
    (data) => data.completed === true);

export const startTimer = (token, todoId, date) =>
  call(API.TIMER_START, 'POST', `/api/v1/todos/${todoId}/timers/start?date=${date}`, token, null, 201);

export const pauseTimer = (token, timerId) =>
  call(API.TIMER_PAUSE, 'PATCH', `/api/v1/timers/${timerId}/status`, token, { action: 'PAUSE' }, 200);

export const resumeTimer = (token, timerId) =>
  call(API.TIMER_RESUME, 'PATCH', `/api/v1/timers/${timerId}/status`, token, { action: 'RESUME' }, 200);

export const finishTimer = (token, timerId, completed) =>
  call(completed ? API.TIMER_COMPLETE : API.TIMER_STOP, 'PATCH',
    `/api/v1/timers/${timerId}/${completed ? 'complete' : 'stop'}`, token, null, 200,
    (data) => Boolean(data.aiFeedback));

export function removeTodo(token, todoId, date) {
  const tags = { name: '정리', kind: 'cleanup' };
  let response = send('DELETE', `/api/v1/todos/${todoId}?date=${date}`, token, null, tags);
  if (response.status === 409) {
    const timerId = send('GET', '/api/v1/timers/active', token, null, tags).json('data.timerId');
    if (timerId) {
      send('PATCH', `/api/v1/timers/${timerId}/stop`, token, null, tags);
      response = send('DELETE', `/api/v1/todos/${todoId}?date=${date}`, token, null, tags);
    }
  }
  if (response.status !== 200) {
    console.warn(`투두 삭제 실패 status=${response.status}`);
  }
}
