import { randomUUID } from "node:crypto";
import {
  createWriteStream,
  existsSync,
  mkdirSync,
} from "node:fs";
import { promises as fs } from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

type RecordingTrack = "customer" | "agent";

export type RuntimeRecording = {
  id: string;
  customerPcmPath: string;
  agentPcmPath: string;
  outputPath: string;
  customerBytes: number;
  agentBytes: number;
  startedAt: Date;
};

export class RuntimeRecorder {
  private readonly rootDir: string;
  private readonly recording: RuntimeRecording;

  private readonly customerStream;
  private readonly agentStream;

  constructor(rootDir: string) {
    this.rootDir = rootDir;

    const id = randomUUID();
    const dir = path.join(rootDir, id);

    mkdirSync(dir, { recursive: true });

    this.recording = {
      id,
      customerPcmPath: path.join(
        dir,
        "customer.pcm"
      ),
      agentPcmPath: path.join(
        dir,
        "agent.pcm"
      ),
      outputPath: path.join(
        dir,
        "recording.wav"
      ),
      customerBytes: 0,
      agentBytes: 0,
      startedAt: new Date(),
    };

    this.customerStream =
      createWriteStream(
        this.recording.customerPcmPath
      );

    this.agentStream =
      createWriteStream(
        this.recording.agentPcmPath
      );
  }

  get metadata(): RuntimeRecording {
    return {
      ...this.recording,
    };
  }

  appendPcm(
    track: RecordingTrack,
    chunk: Buffer
  ): void {
    if (chunk.length === 0) {
      return;
    }

    const stream =
      track === "customer"
        ? this.customerStream
        : this.agentStream;

    if (!stream.write(chunk)) {
      throw new Error(
        `Recording ${track} track write buffer overflow`
      );
    }

    if (track === "customer") {
      this.recording.customerBytes +=
        chunk.length;
    } else {
      this.recording.agentBytes +=
        chunk.length;
    }
  }

  async finalize(): Promise<{
    outputPath: string;
    sizeBytes: number;
    durationSeconds: number;
  }> {
    await Promise.all([
      this.closeStream(
        this.customerStream
      ),
      this.closeStream(
        this.agentStream
      ),
    ]);

    await this.waitForTrackFiles();

    await this.runFfmpeg();

    const stat =
      await fs.stat(
        this.recording.outputPath
      );

    if (stat.size <= 44) {
      throw new Error(
        "Recording output is empty or invalid"
      );
    }

    const durationSeconds =
      await this.readDuration();

    return {
      outputPath:
        this.recording.outputPath,
      sizeBytes:
        stat.size,
      durationSeconds,
    };
  }

  async cleanup(): Promise<void> {
    await fs.rm(
      path.dirname(
        this.recording.outputPath
      ),
      {
        recursive: true,
        force: true,
      }
    );
  }

  private closeStream(
    stream: NodeJS.WritableStream
  ): Promise<void> {
    return new Promise(
      (resolve, reject) => {
        stream.once("finish", resolve);
        stream.once("error", reject);
        stream.end();
      }
    );
  }

  private async waitForTrackFiles(): Promise<void> {
    for (const filePath of [
      this.recording.customerPcmPath,
      this.recording.agentPcmPath,
    ]) {
      if (!existsSync(filePath)) {
        await fs.writeFile(
          filePath,
          Buffer.alloc(0)
        );
      }
    }
  }

  private runFfmpeg(): Promise<void> {
    return new Promise(
      (resolve, reject) => {
        const ffmpeg =
          spawn("ffmpeg", [
            "-y",

            "-f",
            "s16le",
            "-ar",
            "16000",
            "-ac",
            "1",
            "-i",
            this.recording
              .customerPcmPath,

            "-f",
            "s16le",
            "-ar",
            "24000",
            "-ac",
            "1",
            "-i",
            this.recording
              .agentPcmPath,

            "-filter_complex",
            "[0:a]aresample=24000[a0];" +
              "[a0][1:a]amix=" +
              "inputs=2:" +
              "duration=longest:" +
              "dropout_transition=0," +
              "aresample=24000[out]",

            "-map",
            "[out]",

            "-ac",
            "1",
            "-ar",
            "24000",

            "-c:a",
            "pcm_s16le",

            this.recording.outputPath,
          ]);

        let stderr = "";

        ffmpeg.stderr.on(
          "data",
          (chunk) => {
            stderr += chunk.toString();
          }
        );

        ffmpeg.on(
          "error",
          reject
        );

        ffmpeg.on(
          "close",
          (code) => {
            if (code === 0) {
              resolve();
              return;
            }

            reject(
              new Error(
                `ffmpeg recording finalize failed (${code}): ${stderr}`
              )
            );
          }
        );
      }
    );
  }

  private readDuration(): Promise<number> {
    return new Promise(
      (resolve, reject) => {
        const ffprobe =
          spawn("ffprobe", [
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            this.recording.outputPath,
          ]);

        let output = "";

        ffprobe.stdout.on(
          "data",
          (chunk) => {
            output += chunk.toString();
          }
        );

        ffprobe.on(
          "error",
          reject
        );

        ffprobe.on(
          "close",
          (code) => {
            if (code !== 0) {
              reject(
                new Error(
                  "ffprobe failed to determine recording duration"
                )
              );
              return;
            }

            const value =
              Number.parseFloat(
                output.trim()
              );

            if (
              !Number.isFinite(value) ||
              value < 0
            ) {
              reject(
                new Error(
                  "Invalid recording duration"
                )
              );
              return;
            }

            resolve(
              Math.ceil(value)
            );
          }
        );
      }
    );
  }
}
