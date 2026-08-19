import { promises as fs } from "node:fs";
import path from "node:path";

import type {
  RecordingStorage,
  RecordingStorageObject,
} from "./storage";

export class LocalRecordingStorage
  implements RecordingStorage
{
  constructor(
    private readonly rootDir: string
  ) {}

  async putObject(
    storageKey: string,
    data: Buffer,
    contentType: string
  ): Promise<RecordingStorageObject> {
    const filePath =
      this.resolve(storageKey);

    await fs.mkdir(
      path.dirname(filePath),
      { recursive: true }
    );

    await fs.writeFile(
      filePath,
      data
    );

    return {
      storageKey,
      contentType,
      sizeBytes: data.length,
    };
  }

  async getObject(
    storageKey: string
  ): Promise<Buffer> {
    return fs.readFile(
      this.resolve(storageKey)
    );
  }

  async deleteObject(
    storageKey: string
  ): Promise<void> {
    await fs.rm(
      this.resolve(storageKey),
      { force: true }
    );
  }

  async exists(
    storageKey: string
  ): Promise<boolean> {
    try {
      await fs.access(
        this.resolve(storageKey)
      );
      return true;
    } catch {
      return false;
    }
  }

  private resolve(
    storageKey: string
  ): string {
    const root =
      path.resolve(this.rootDir);

    const resolved =
      path.resolve(
        root,
        storageKey
      );

    if (
      resolved !== root &&
      !resolved.startsWith(
        `${root}${path.sep}`
      )
    ) {
      throw new Error(
        "Invalid recording storage key"
      );
    }

    return resolved;
  }
}
