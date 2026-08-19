CREATE TABLE transcripts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  organization_id UUID NOT NULL
    REFERENCES organizations(id)
    ON DELETE CASCADE,

  call_id UUID NOT NULL UNIQUE
    REFERENCES calls(id)
    ON DELETE CASCADE,

  status TEXT NOT NULL DEFAULT 'active'
    CHECK (
      status IN (
        'active',
        'completed',
        'failed'
      )
    ),

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_transcripts_organization_id
  ON transcripts(organization_id);

CREATE INDEX idx_transcripts_call_id
  ON transcripts(call_id);


CREATE TABLE transcript_turns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  transcript_id UUID NOT NULL
    REFERENCES transcripts(id)
    ON DELETE CASCADE,

  organization_id UUID NOT NULL
    REFERENCES organizations(id)
    ON DELETE CASCADE,

  sequence_number BIGINT NOT NULL,

  speaker_role TEXT NOT NULL
    CHECK (
      speaker_role IN (
        'customer',
        'agent'
      )
    ),

  speaker_identity TEXT NOT NULL,

  text TEXT NOT NULL,

  occurred_at TIMESTAMPTZ NOT NULL,

  is_final BOOLEAN NOT NULL DEFAULT TRUE,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT transcript_turns_sequence_unique
    UNIQUE (
      transcript_id,
      sequence_number
    )
);

CREATE INDEX idx_transcript_turns_transcript_id
  ON transcript_turns(transcript_id);

CREATE INDEX idx_transcript_turns_organization_id
  ON transcript_turns(organization_id);

CREATE INDEX idx_transcript_turns_order
  ON transcript_turns(
    transcript_id,
    sequence_number
  );
