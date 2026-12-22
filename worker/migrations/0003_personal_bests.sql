-- A private browser identifier groups rides without treating an X handle as proof of identity.
ALTER TABLE runs ADD COLUMN rider TEXT;
CREATE INDEX rider_best ON runs(rider, points DESC) WHERE hidden=0 AND rider IS NOT NULL;
CREATE INDEX unranked_runs ON runs(points DESC, time, end DESC, id) WHERE hidden=0 AND rules_version=0;
