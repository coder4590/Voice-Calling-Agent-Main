import { describe, expect, it } from "vitest";

import type {
  RecordingStorage,
  RecordingStorageObject,
} from "../../../src/control-plane/recordings/storage";

describe("Recording storage contract", () => {
  it("supports the required storage operations", async () => {
    const stored = new Map<string, Buffer>();

    const storage: RecordingStorage = {
      async putObject(
        storageKey,
        data,
        contentType
      ): Promise<RecordingStorageObject> {
        stored.set(storageKey, data);

        return {
          storageKey,
          contentType,
          sizeBytes: data.length,
        };
      },

      async getObject(storageKey) {
        const data = stored.get(storageKey);

        if (!data) {
          throw new Error("Object not found");
        }

        return data;
      },

      async deleteObject(storageKey) {
        stored.delete(storageKey);
      },

      async exists(storageKey) {
        return stored.has(storageKey);
      },
    };

    const data = Buffer.from("recording");

    const result = await storage.putObject(
      "org-1/call-1/recording.wav",
      data,
      "audio/wav"
    );

    expect(result.storageKey).toBe(
      "org-1/call-1/recording.wav"
    );
    expect(result.contentType).toBe(
      "audio/wav"
    );
    expect(result.sizeBytes).toBe(
      data.length
    );

    expect(
      await storage.exists(
        "org-1/call-1/recording.wav"
      )
    ).toBe(true);

    expect(
      await storage.getObject(
        "org-1/call-1/recording.wav"
      )
    ).toEqual(data);

    await storage.deleteObject(
      "org-1/call-1/recording.wav"
    );

    expect(
      await storage.exists(
        "org-1/call-1/recording.wav"
      )
    ).toBe(false);
  });
});
