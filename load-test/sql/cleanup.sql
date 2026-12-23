DELETE FROM users
WHERE provider = 'GOOGLE'
  AND provider_id LIKE 'loadtest-%'
  AND email LIKE '%@loadtest.invalid';
