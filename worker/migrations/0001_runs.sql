CREATE TABLE IF NOT EXISTS runs (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  receipt TEXT NOT NULL UNIQUE,
  handle TEXT NOT NULL,
  points INTEGER NOT NULL,
  time REAL NOT NULL,
  end INTEGER NOT NULL,
  passed INTEGER NOT NULL,
  total INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS top_runs ON runs(points DESC, time ASC, end DESC, id);
