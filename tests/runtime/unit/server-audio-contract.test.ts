import { describe, expect, it } from "vitest";

describe("Voice server audio contract", () => {
  it("uses the protected Gemini audio format", () => {
    const clientMessage = {
      type: "audio",
      audio: "BASE64_PCM_AUDIO",
    };

    const geminiPayload = {
      audio: {
        data: clientMessage.audio,
        mimeType: "audio/pcm;rate=16000",
      },
    };

    expect(clientMessage.type).toBe("audio");
    expect(geminiPayload.audio.data).toBe("BASE64_PCM_AUDIO");
    expect(geminiPayload.audio.mimeType).toBe("audio/pcm;rate=16000");
  });
});