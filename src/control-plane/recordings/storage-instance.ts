import path from "node:path";

import type {
  RecordingStorage,
} from "./storage";
import {
  LocalRecordingStorage,
} from "./storage-local";

const root =
  process.env.RECORDING_STORAGE_DIR ??
  path.join(
    process.cwd(),
    ".data",
    "recordings"
  );

export const recordingStorage:
  RecordingStorage =
    new LocalRecordingStorage(
      root
    );
