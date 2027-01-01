SET @today = DATE(UTC_TIMESTAMP() + INTERVAL 9 HOUR);
SET @now = UTC_TIMESTAMP(6);

START TRANSACTION;

INSERT INTO users (
    provider, provider_id, name, email, language, zone_id, wake_up_time, bed_time,
    prediction_accuracy, onboarding_completed, terms_agreed, created_at, updated_at
)
WITH RECURSIVE seq (n) AS (
    SELECT 1 UNION ALL SELECT n + 1 FROM seq WHERE n < 100
)
SELECT 'GOOGLE', CONCAT('loadtest-', n), CONCAT('loadtest-', n), CONCAT('loadtest-', n, '@loadtest.invalid'),
       'KO', 'Asia/Seoul', '07:00:00', '23:00:00', 2, TRUE, TRUE, @now, @now
FROM seq;

INSERT INTO tags (user_id, name, is_default)
SELECT id, '부하테스트', FALSE
FROM users
WHERE provider_id LIKE 'loadtest-%';

INSERT INTO todos (
    user_id, title, start_date, end_date, repeat_type, duration_seconds, priority, tag_id,
    deleted_from_calendar, disconnected_from_calendar, created_at, updated_at
)
WITH RECURSIVE days (d) AS (
    SELECT -29 UNION ALL SELECT d + 1 FROM days WHERE d < 7
), slots (s) AS (
    SELECT 1 UNION ALL SELECT s + 1 FROM slots WHERE s < 5
)
SELECT u.id, CONCAT('기본 투두 ', s), @today + INTERVAL d DAY, @today + INTERVAL d DAY, 'NONE', 1800, 'MEDIUM', t.id,
       FALSE, FALSE, @now, @now
FROM users u
JOIN tags t ON t.user_id = u.id
CROSS JOIN days
CROSS JOIN slots
WHERE u.provider_id LIKE 'loadtest-%';

INSERT INTO todo_instances (todo_id, instance_date, completed, sort_order, timer_status, created_at, updated_at)
SELECT t.id, t.start_date, TRUE, CAST(RIGHT(t.title, 1) AS UNSIGNED) - 1, 'STOPPED', @now, @now
FROM todos t
JOIN users u ON u.id = t.user_id
WHERE u.provider_id LIKE 'loadtest-%'
  AND t.start_date < @today;

INSERT INTO timer_records (
    user_id, todo_id, planned_seconds, extended_seconds, started_at, target_date,
    ended_at, actual_seconds, status, ai_feedback, created_at
)
SELECT u.id, t.id, 1800, 0, TIMESTAMP(t.start_date, '03:00:00'), t.start_date,
       TIMESTAMP(t.start_date, '03:25:00'), 1500, 'COMPLETED', '기본 피드백', TIMESTAMP(t.start_date, '03:00:00')
FROM todos t
JOIN users u ON u.id = t.user_id
WHERE u.provider_id LIKE 'loadtest-%'
  AND t.start_date < @today;

INSERT INTO timer_sessions (timer_record_id, started_at, paused_at)
SELECT r.id, r.started_at, r.ended_at
FROM timer_records r
JOIN users u ON u.id = r.user_id
WHERE u.provider_id LIKE 'loadtest-%';

COMMIT;
