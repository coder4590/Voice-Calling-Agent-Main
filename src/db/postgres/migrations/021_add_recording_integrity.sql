ALTER TABLE recordings
  ADD COLUMN checksum_sha256 TEXT;

ALTER TABLE recordings
  ADD CONSTRAINT recordings_checksum_valid
  CHECK (
    checksum_sha256 IS NULL
    OR checksum_sha256 ~ '^[0-9a-fA-F]{64}$'
  );
