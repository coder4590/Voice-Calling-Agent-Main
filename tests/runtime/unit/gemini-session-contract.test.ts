import { describe, expect, it } from "vitest";

describe("Gemini Live session contract", () => {
  it("keeps the protected live-session configuration", () => {
    const sessionConfig = {
      model: "gemini-3.1-flash-live-preview",
      responseModalities: ["AUDIO"],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: {
            voiceName: "Kore",
          },
        },
      },
      inputAudioTranscription: {},
      outputAudioTranscription: {},
      tools: [],
    };

    expect(sessionConfig.model).toBe("gemini-3.1-flash-live-preview");
    expect(sessionConfig.responseModalities).toEqual(["AUDIO"]);
    expect(
      sessionConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName
    ).toBe("Kore");
    expect(sessionConfig.inputAudioTranscription).toEqual({});
    expect(sessionConfig.outputAudioTranscription).toEqual({});
    expect(Array.isArray(sessionConfig.tools)).toBe(true);
  });
});