CREATE TABLE deployments (
  id BIGSERIAL PRIMARY KEY,
  service VARCHAR(80) NOT NULL CHECK (length(trim(service)) > 0),
  version VARCHAR(40) NOT NULL CHECK (length(trim(version)) > 0),
  environment TEXT NOT NULL CHECK (environment IN ('development','staging','production')),
  status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','running','success','failed','rolled_back')),
  note VARCHAR(500) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE deployment_events (
  id BIGSERIAL PRIMARY KEY,
  deployment_id BIGINT NOT NULL,
  service VARCHAR(80) NOT NULL,
  version VARCHAR(40) NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('created','status_changed','deleted')),
  previous_status TEXT,
  new_status TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Audit rows intentionally survive deletion of the deployment record.
CREATE INDEX deployments_environment_status_idx ON deployments(environment,status);
CREATE INDEX deployment_events_deployment_idx ON deployment_events(deployment_id);
