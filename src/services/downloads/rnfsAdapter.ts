import {
  DocumentDirectoryPath,
  downloadFile,
  exists,
  getFSInfo,
  mkdir,
  moveFile,
  readDir,
  stat,
  stopDownload,
  unlink,
} from '@dr.pogodin/react-native-fs';
import { DownloadFs } from './types';

/**
 * react-native-fs implementation of the download ports.
 *
 * Audio stays flat in DocumentDirectoryPath, where older versions put it and
 * where the reader looks for it. In-progress files go to a sub-folder of the
 * same directory, so the final rename never crosses volumes.
 */
export const rnfsAdapter: DownloadFs = {
  audioDir: DocumentDirectoryPath,
  tempDir: `${DocumentDirectoryPath}/audio-downloads-tmp`,

  async readDir(path) {
    const entries = await readDir(path);
    return entries.map(entry => ({
      name: entry.name,
      size: Number(entry.size) || 0,
      isFile: entry.isFile(),
    }));
  },

  async fileSize(path) {
    if (!(await exists(path))) return null;
    const info = await stat(path);
    return info.isFile() ? Number(info.size) || 0 : null;
  },

  async mkdir(path) {
    await mkdir(path, { NSURLIsExcludedFromBackupKey: true });
  },

  unlink: path => unlink(path),

  moveFile: (from, to) => moveFile(from, to),

  downloadFile({ fromUrl, toFile, onProgress }) {
    return downloadFile({
      fromUrl,
      toFile,
      // Without this, iOS also keeps every file in the shared URL cache.
      cacheable: false,
      connectionTimeout: 15_000,
      readTimeout: 20_000,
      progressInterval: 250,
      // Some platforms only report progress when a begin callback is set.
      begin: () => {},
      progress: result => onProgress(result.bytesWritten),
    });
  },

  stopDownload: jobId => stopDownload(jobId),

  async getFreeSpace() {
    try {
      const info = await getFSInfo();
      return Number(info.freeSpace);
    } catch {
      return null;
    }
  },
};
