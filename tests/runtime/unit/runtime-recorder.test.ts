import {
  afterEach,
  describe,
  expect,
  it,
} from "vitest";

import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";

import {
  RuntimeRecorder,
} from "../../../src/runtime/recordings/recorder";

describe("Runtime recorder", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(
      tempDirs.map((dir) =>
        fs.rm(dir, {
          recursive: true,
          force: true,
        })
      )
    );

    tempDirs.length = 0;
  });

  it("captures both tracks and produces a valid WAV", async () => {
    const dir =
      await fs.mkdtemp(
        path.join(
          os.tmpdir(),
          "runtime-recorder-"
        )
      );

    tempDirs.push(dir);

    const recorder =
      new RuntimeRecorder(
        dir
      );

    const customerSamples =
      Buffer.alloc(
        16000 * 2
      );

    const agentSamples =
      Buffer.alloc(
        24000 * 2
      );

    recorder.appendPcm(
      "customer",
      customerSamples
    );

    recorder.appendPcm(
      "agent",
      agentSamples
    );

    const result =
      await recorder.finalize();

    expect(
      result.sizeBytes
    ).toBeGreaterThan(44);

    expect(
      result.durationSeconds
    ).toBeGreaterThan(0);

    await expect(
  fs.access(
    result.outputPath
  )
).resolves.toBeUndefined();

    await recorder.cleanup();

    await expect(
      fs.access(
        result.outputPath
      )
    ).rejects.toThrow();
  });
});
