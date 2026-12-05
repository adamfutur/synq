CREATE TABLE connections (
  low_id varchar NOT NULL REFERENCES users(id),
  high_id varchar NOT NULL REFERENCES users(id),
  requester_id varchar REFERENCES users(id),
  state text NOT NULL DEFAULT 'none',
  low_blocked boolean NOT NULL DEFAULT false,
  high_blocked boolean NOT NULL DEFAULT false,
  PRIMARY KEY (low_id, high_id),
  CONSTRAINT connections_distinct CHECK (low_id <> high_id),
  CONSTRAINT connections_state CHECK (state IN ('none','pending','accepted','declined')),
  CONSTRAINT connections_requester CHECK ((state = 'none' AND requester_id IS NULL) OR
    (state <> 'none' AND requester_id IS NOT NULL AND requester_id IN (low_id, high_id)))
);
CREATE INDEX connections_high_idx ON connections(high_id);
