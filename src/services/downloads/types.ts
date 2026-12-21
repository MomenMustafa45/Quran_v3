/**
 * Ports the download service depends on, so the engine can run under Jest
 * with fakes and in the app with react-native-fs and MMKV.
 */

export type DirEntry = { name: string; size: number; isFile: boolean };

export type DownloadHandle = {
  jobId: number;
  promise: Promise<{ statusCode: number; bytesWritten: number }>;
};

export interface DownloadFs {
  /** Directory audio files live in (flat). */
  readonly audioDir: string;
  /** Directory for in-progress downloads, on the same volume as audioDir. */
  readonly tempDir: string;
  readDir(path: string): Promise<DirEntry[]>;
  /** Size in bytes, or null if the file does not exist. */
  fileSize(path: string): Promise<number | null>;
  mkdir(path: string): Promise<void>;
  unlink(path: string): Promise<void>;
  moveFile(from: string, to: string): Promise<void>;
  downloadFile(options: {
    fromUrl: string;
    toFile: string;
    onProgress: (bytesWritten: number) => void;
  }): DownloadHandle;
  stopDownload(jobId: number): void;
  /** Free bytes on the volume, or null if unknown. */
  getFreeSpace(): Promise<number | null>;
}

export interface KeyValueStore {
  getString(key: string): string | undefined;
  setString(key: string, value: string): void;
  getBoolean(key: string): boolean | undefined;
  setBoolean(key: string, value: boolean): void;
}

export type Listener = () => void;
