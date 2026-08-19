import { db } from "../../db/postgres/client";

export type TranscriptStatus =
  | "active"
  | "completed"
  | "failed";

export type TranscriptSpeakerRole =
  | "customer"
  | "agent";

export type Transcript = {
  id: string;
  organizationId: string;
  callId: string;
  status: TranscriptStatus;
  createdAt: Date;
  updatedAt: Date;
};

export type TranscriptTurn = {
  id: string;
  transcriptId: string;
  organizationId: string;
  sequenceNumber: number;
  speakerRole: TranscriptSpeakerRole;
  speakerIdentity: string;
  text: string;
  occurredAt: Date;
  isFinal: boolean;
  createdAt: Date;
};

function mapTranscript(row: any): Transcript {
  return {
    id: row.id,
    organizationId: row.organization_id,
    callId: row.call_id,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapTranscriptTurn(
  row: any
): TranscriptTurn {
  return {
    id: row.id,
    transcriptId:
      row.transcript_id,
    organizationId:
      row.organization_id,
    sequenceNumber:
      Number(row.sequence_number),
    speakerRole:
      row.speaker_role,
    speakerIdentity:
      row.speaker_identity,
    text: row.text,
    occurredAt:
      row.occurred_at,
    isFinal:
      row.is_final,
    createdAt:
      row.created_at,
  };
}

export async function createTranscript(
  organizationId: string,
  callId: string
): Promise<Transcript> {
  const result = await db.query(
    `
      INSERT INTO transcripts (
        organization_id,
        call_id
      )
      VALUES ($1, $2)
      RETURNING *
    `,
    [
      organizationId,
      callId,
    ]
  );

  return mapTranscript(
    result.rows[0]
  );
}

export async function getTranscript(
  organizationId: string,
  transcriptId: string
): Promise<Transcript | null> {
  const result = await db.query(
    `
      SELECT *
      FROM transcripts
      WHERE organization_id = $1
        AND id = $2
      LIMIT 1
    `,
    [
      organizationId,
      transcriptId,
    ]
  );

  if (
    result.rows.length === 0
  ) {
    return null;
  }

  return mapTranscript(
    result.rows[0]
  );
}

export async function getTranscriptByCall(
  organizationId: string,
  callId: string
): Promise<Transcript | null> {
  const result = await db.query(
    `
      SELECT *
      FROM transcripts
      WHERE organization_id = $1
        AND call_id = $2
      LIMIT 1
    `,
    [
      organizationId,
      callId,
    ]
  );

  if (
    result.rows.length === 0
  ) {
    return null;
  }

  return mapTranscript(
    result.rows[0]
  );
}

export type AppendTranscriptTurnInput = {
  organizationId: string;
  transcriptId: string;
  sequenceNumber: number;
  speakerRole: TranscriptSpeakerRole;
  speakerIdentity: string;
  text: string;
  occurredAt?: Date;
  isFinal?: boolean;
};

export async function appendTranscriptTurn(
  input: AppendTranscriptTurnInput
): Promise<TranscriptTurn> {
  const speakerIdentity =
    input.speakerIdentity.trim();

  const text =
    input.text.trim();

  if (!speakerIdentity) {
    throw new Error(
      "Transcript speaker identity is required"
    );
  }

  if (!text) {
    throw new Error(
      "Transcript text is required"
    );
  }

  if (
    !Number.isInteger(
      input.sequenceNumber
    ) ||
    input.sequenceNumber < 1
  ) {
    throw new Error(
      "Transcript sequence number must be a positive integer"
    );
  }

  const result = await db.query(
    `
      INSERT INTO transcript_turns (
        transcript_id,
        organization_id,
        sequence_number,
        speaker_role,
        speaker_identity,
        text,
        occurred_at,
        is_final
      )
      VALUES (
        $1,
        $2,
        $3,
        $4,
        $5,
        $6,
        COALESCE($7, NOW()),
        COALESCE($8, TRUE)
      )
      RETURNING *
    `,
    [
      input.transcriptId,
      input.organizationId,
      input.sequenceNumber,
      input.speakerRole,
      speakerIdentity,
      text,
      input.occurredAt ??
        null,
      input.isFinal ??
        true,
    ]
  );

  return mapTranscriptTurn(
    result.rows[0]
  );
}

export async function listTranscriptTurns(
  organizationId: string,
  transcriptId: string
): Promise<TranscriptTurn[]> {
  const result = await db.query(
    `
      SELECT *
      FROM transcript_turns
      WHERE organization_id = $1
        AND transcript_id = $2
      ORDER BY sequence_number ASC
    `,
    [
      organizationId,
      transcriptId,
    ]
  );

  return result.rows.map(
    mapTranscriptTurn
  );
}

export async function completeTranscript(
  organizationId: string,
  transcriptId: string
): Promise<Transcript | null> {
  const result = await db.query(
    `
      UPDATE transcripts
      SET
        status = 'completed',
        updated_at = NOW()
      WHERE organization_id = $1
        AND id = $2
        AND status = 'active'
      RETURNING *
    `,
    [
      organizationId,
      transcriptId,
    ]
  );

  if (
    result.rows.length === 0
  ) {
    return null;
  }

  return mapTranscript(
    result.rows[0]
  );
}

export async function failTranscript(
  organizationId: string,
  transcriptId: string
): Promise<Transcript | null> {
  const result = await db.query(
    `
      UPDATE transcripts
      SET
        status = 'failed',
        updated_at = NOW()
      WHERE organization_id = $1
        AND id = $2
        AND status = 'active'
      RETURNING *
    `,
    [
      organizationId,
      transcriptId,
    ]
  );

  if (
    result.rows.length === 0
  ) {
    return null;
  }

  return mapTranscript(
    result.rows[0]
  );
}
