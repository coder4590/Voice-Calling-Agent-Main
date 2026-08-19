export type RuntimeTranscriptSpeaker =
  | "customer"
  | "agent";

export type PersistRuntimeTranscriptTurnInput = {
  organizationId: string;
  transcriptId: string;
  sequenceNumber: number;
  speakerRole: RuntimeTranscriptSpeaker;
  speakerIdentity: string;
  text: string;
  occurredAt?: Date;
  isFinal?: boolean;
};

export function buildRuntimeTranscriptTurn(
  input: PersistRuntimeTranscriptTurnInput
) {
  return {
    organizationId: input.organizationId,
    transcriptId: input.transcriptId,
    sequenceNumber: input.sequenceNumber,
    speakerRole: input.speakerRole,
    speakerIdentity: input.speakerIdentity,
    text: input.text,
    occurredAt:
      input.occurredAt ?? new Date(),
    isFinal:
      input.isFinal ?? true,
  };
}
