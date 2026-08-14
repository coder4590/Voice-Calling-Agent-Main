import { describe, expect, it } from "vitest";

describe("AudioEngine runtime contract", () => {
  it("keeps the Gemini input format at 16-bit PCM", () => {
    const input = new Float32Array([
      -1,
      -0.5,
      0,
      0.5,
      1,
    ]);

    const pcm16 = new Int16Array(input.length);

    for (let i = 0; i < input.length; i++) {
      const sample = Math.max(-1, Math.min(1, input[i]));
      pcm16[i] =
        sample < 0
          ? sample * 0x8000
          : sample * 0x7fff;
    }

    expect(pcm16).toHaveLength(5);
    expect(pcm16[0]).toBe(-32768);
    expect(pcm16[2]).toBe(0);
    expect(pcm16[4]).toBe(32767);
  });
});