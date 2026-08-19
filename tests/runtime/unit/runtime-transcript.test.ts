import { describe, expect, it } from "vitest";

import {
  buildRuntimeTranscriptTurn,
} from "../../../src/runtime/transcripts/runtime-transcript";

describe("Runtime transcript helper", () => {
  it("builds a customer transcript turn", () => {
    const occurredAt =
      new Date("2026-08-19T00:00:00.000Z");

    const turn =
      buildRuntimeTranscriptTurn({
        organizationId: "org-1",
        transcriptId: "transcript-1",
        sequenceNumber: 1,
        speakerRole: "customer",
        speakerIdentity: "CUSTOMER",
        text: "Assalam-o-Alaikum",
        occurredAt,
      });

    expect(turn).toEqual({
      organizationId: "org-1",
      transcriptId: "transcript-1",
      sequenceNumber: 1,
      speakerRole: "customer",
      speakerIdentity: "CUSTOMER",
      text: "Assalam-o-Alaikum",
      occurredAt,
      isFinal: true,
    });
  });

  it("builds an agent transcript turn", () => {
    const turn =
      buildRuntimeTranscriptTurn({
        organizationId: "org-1",
        transcriptId: "transcript-1",
        sequenceNumber: 2,
        speakerRole: "agent",
        speakerIdentity: "FATIMA",
        text: "Wa Alaikum Assalam",
      });

    expect(turn.speakerRole).toBe("agent");
    expect(turn.speakerIdentity).toBe("FATIMA");
    expect(turn.sequenceNumber).toBe(2);
    expect(turn.isFinal).toBe(true);
    expect(turn.occurredAt).toBeInstanceOf(Date);
  });
});
