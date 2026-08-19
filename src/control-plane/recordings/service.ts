import { db } from "../../db/postgres/client";

export type RecordingStatus =
  | "pending"
  | "recording"
  | "available"
  | "failed";

export type Recording = {
  id: string;
  organizationId: string;
  callId: string;
  status: RecordingStatus;
  storageKey: string | null;
  contentType: string | null;
  sizeBytes: number | null;
  checksumSha256: string | null;
  durationSeconds: number | null;
  startedAt: Date | null;
  endedAt: Date | null;
  failureCode: string | null;
  failureMessage: string | null;
  retentionExpiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

function mapRecording(
  row: any
): Recording {
  return {
    id: row.id,
    organizationId: row.organization_id,
    callId: row.call_id,
    status: row.status,
    storageKey: row.storage_key ?? null,
    contentType: row.content_type ?? null,
    sizeBytes:
      row.size_bytes === null
        ? null
        : Number(row.size_bytes),
    checksumSha256:
      row.checksum_sha256 ?? null,
    durationSeconds:
      row.duration_seconds ?? null,
    startedAt:
      row.started_at ?? null,
    endedAt:
      row.ended_at ?? null,
    failureCode:
      row.failure_code ?? null,
    failureMessage:
      row.failure_message ?? null,
    retentionExpiresAt:
      row.retention_expires_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function createRecording(
  organizationId: string,
  callId: string
): Promise<Recording> {
  const result = await db.query(
    `
      INSERT INTO recordings (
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

  return mapRecording(
    result.rows[0]
  );
}

export async function getRecording(
  organizationId: string,
  recordingId: string
): Promise<Recording | null> {
  const result = await db.query(
    `
      SELECT *
      FROM recordings
      WHERE organization_id = $1
        AND id = $2
      LIMIT 1
    `,
    [
      organizationId,
      recordingId,
    ]
  );

  if (
    result.rows.length === 0
  ) {
    return null;
  }

  return mapRecording(
    result.rows[0]
  );
}

export async function getRecordingByCall(
  organizationId: string,
  callId: string
): Promise<Recording | null> {
  const result = await db.query(
    `
      SELECT *
      FROM recordings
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

  return mapRecording(
    result.rows[0]
  );
}


export async function markRecordingAvailable(
  organizationId: string,
  recordingId: string,
  input: {
    storageKey: string;
    contentType: string;
    sizeBytes: number;
    checksumSha256: string;
    durationSeconds: number;
    startedAt?: Date | null;
    endedAt?: Date | null;
  }
): Promise<Recording | null> {
  const result = await db.query(
    `
      UPDATE recordings
      SET
        status = 'available',
        storage_key = $3,
        content_type = $4,
        size_bytes = $5,
        checksum_sha256 = $6,
        duration_seconds = $7,
        started_at = $8,
        ended_at = $9,
        failure_code = NULL,
        failure_message = NULL,
        updated_at = NOW()
      WHERE organization_id = $1
        AND id = $2
        AND status IN ('pending', 'recording')
      RETURNING *
    `,
    [
      organizationId,
      recordingId,
      input.storageKey,
      input.contentType,
      input.sizeBytes,
      input.checksumSha256,
      input.durationSeconds,
      input.startedAt ?? null,
      input.endedAt ?? null,
    ]
  );

  if (result.rows.length === 0) {
    return null;
  }

  return mapRecording(
    result.rows[0]
  );
}

export async function failRecording(
  organizationId: string,
  recordingId: string,
  failureCode: string,
  failureMessage: string
): Promise<Recording | null> {
  const result = await db.query(
    `
      UPDATE recordings
      SET
        status = 'failed',
        failure_code = $3,
        failure_message = $4,
        updated_at = NOW()
      WHERE organization_id = $1
        AND id = $2
        AND status IN ('pending', 'recording')
      RETURNING *
    `,
    [
      organizationId,
      recordingId,
      failureCode,
      failureMessage,
    ]
  );

  if (result.rows.length === 0) {
    return null;
  }

  return mapRecording(
    result.rows[0]
  );
}

export async function markRecordingRecording(
  organizationId: string,
  recordingId: string,
  startedAt: Date
): Promise<Recording | null> {
  const result = await db.query(
    `
      UPDATE recordings
      SET
        status = 'recording',
        started_at = $3,
        updated_at = NOW()
      WHERE organization_id = $1
        AND id = $2
        AND status = 'pending'
      RETURNING *
    `,
    [
      organizationId,
      recordingId,
      startedAt,
    ]
  );

  if (result.rows.length === 0) {
    return null;
  }

  return mapRecording(
    result.rows[0]
  );
}
