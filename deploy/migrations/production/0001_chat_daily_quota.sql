-- 每个 UTC 日期一行，记录当天已放行的 POST /api/chat 次数。
CREATE TABLE IF NOT EXISTS chat_daily_quota (
  day TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0
);
