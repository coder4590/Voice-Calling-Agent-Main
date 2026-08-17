ALTER TABLE agent_revisions
ADD COLUMN voice_profile JSONB
NOT NULL DEFAULT '{}'::jsonb;
