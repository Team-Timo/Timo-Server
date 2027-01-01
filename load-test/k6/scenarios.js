import { sleep } from 'k6';
import { THINK_TIME } from './config.js';
import {
  completeTodo,
  createTodo,
  finishTimer,
  pauseTimer,
  readHome,
  readStatisticsCalendar,
  readStatisticsSummary,
  recommendDuration,
  removeTodo,
  resumeTimer,
  startTimer,
} from './api.js';

const KOREA_OFFSET_MILLIS = 9 * 60 * 60 * 1000;

function today() {
  return new Date(Date.now() + KOREA_OFFSET_MILLIS).toISOString().slice(0, 10);
}

function think() {
  const [min, max] = THINK_TIME;
  sleep(min + Math.random() * (max - min));
}

export function viewScenario(token) {
  const yearMonth = today().slice(0, 7);
  readHome(token);
  think();
  readStatisticsSummary(token, yearMonth);
  readStatisticsCalendar(token, yearMonth);
  think();
}

export function todoScenario(token) {
  const date = today();
  readHome(token);
  think();
  recommendDuration(token, '부하테스트 투두');
  think();
  const todo = createTodo(token, '부하테스트 투두', date);
  if (todo === null) {
    think();
    return;
  }
  think();
  completeTodo(token, todo.todoId, date);
  think();
  readHome(token);
  removeTodo(token, todo.todoId, date);
  think();
}

export function timerScenario(token, completed) {
  const date = today();
  const todo = createTodo(token, '부하테스트 타이머', date);
  if (todo === null) {
    think();
    return;
  }
  think();
  useTimer(token, todo.todoId, date, completed);
  readHome(token);
  removeTodo(token, todo.todoId, date);
  think();
}

function useTimer(token, todoId, date, completed) {
  const timer = startTimer(token, todoId, date);
  think();
  if (timer === null) {
    return;
  }
  if (pauseTimer(token, timer.timerId) !== null) {
    think();
    resumeTimer(token, timer.timerId);
  }
  think();
  finishTimer(token, timer.timerId, completed);
  think();
}
