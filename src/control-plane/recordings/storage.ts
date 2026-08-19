export type RecordingStorageObject = {
  storageKey: string;
  contentType: string;
  sizeBytes: number;
};

export interface RecordingStorage {
  putObject(
    storageKey: string,
    data: Buffer,
    contentType: string
  ): Promise<RecordingStorageObject>;

  getObject(
    storageKey: string
  ): Promise<Buffer>;

  deleteObject(
    storageKey: string
  ): Promise<void>;

  exists(
    storageKey: string
  ): Promise<boolean>;
}
