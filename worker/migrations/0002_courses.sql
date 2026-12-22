-- Keep old scores visible in All-time. Their submission date is unknown.
ALTER TABLE runs ADD COLUMN created_at INTEGER;
ALTER TABLE runs ADD COLUMN course_id TEXT;
ALTER TABLE runs ADD COLUMN rules_version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE runs ADD COLUMN flips INTEGER;
ALTER TABLE runs ADD COLUMN coins INTEGER;
ALTER TABLE runs ADD COLUMN hops INTEGER;
ALTER TABLE runs ADD COLUMN escaped INTEGER;
ALTER TABLE runs ADD COLUMN lost INTEGER;
ALTER TABLE runs ADD COLUMN alt_hits INTEGER;
ALTER TABLE runs ADD COLUMN ped_hits INTEGER;
ALTER TABLE runs ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0 CHECK(hidden IN (0,1));
DROP INDEX top_runs;
CREATE INDEX visible_runs ON runs(points DESC, time, end DESC, id) WHERE hidden=0;
CREATE INDEX recent_runs ON runs(created_at) WHERE hidden=0;
CREATE TABLE courses (
  end INTEGER PRIMARY KEY, total INTEGER NOT NULL, snapshot TEXT NOT NULL
);
-- Created inside D1. No signing secret is copied into the repository or client.
CREATE TABLE board_key (id INTEGER PRIMARY KEY CHECK(id=1), secret TEXT NOT NULL);
INSERT INTO board_key VALUES (1,hex(randomblob(32)));
