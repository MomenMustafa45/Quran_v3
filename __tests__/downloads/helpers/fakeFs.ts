import {
  DownloadFs,
  KeyValueStore,
} from '../../../src/services/downloads/types';

type Response = { status?: number; size?: number } | Error;

type ActiveDownload = {
  jobId: number;
  url: string;
  name: string;
  toFile: string;
  onProgress: (bytes: number) => void;
  resolve: (r: { statusCode: number; bytesWritten: number }) => void;
  reject: (e: Error) => void;
};

const nameOfUrl = (url: string) => url.split('/').pop()!;
const dirname = (path: string) => path.slice(0, path.lastIndexOf('/'));
const basename = (path: string) => path.slice(path.lastIndexOf('/') + 1);

/**
 * In-memory file system. Downloads stay open until the test (or `respond`)
 * settles them, so concurrency, pause and cancel can be observed.
 */
export class FakeFs implements DownloadFs {
  readonly audioDir = '/docs';
  readonly tempDir = '/docs/tmp';

  files = new Map<string, number>();
  active = new Map<number, ActiveDownload>();
  started: string[] = [];
  stopped: string[] = [];
  maxConcurrent = 0;
  freeSpace: number | null = 50 * 1024 ** 3;
  /** Automatic answer per file name; undefined leaves the download open. */
  respond: ((name: string) => Response | undefined) | null = () => ({});
  private nextJobId = 1;

  addAudio(name: string, size = 1000) {
    this.files.set(`${this.audioDir}/${name}`, size);
  }

  hasAudio(name: string) {
    return (this.files.get(`${this.audioDir}/${name}`) ?? 0) > 0;
  }

  activeNames() {
    return [...this.active.values()].map(d => d.name);
  }

  async readDir(path: string) {
    return [...this.files.entries()]
      .filter(([p]) => dirname(p) === path)
      .map(([p, size]) => ({ name: basename(p), size, isFile: true }));
  }

  async fileSize(path: string) {
    return this.files.has(path) ? this.files.get(path)! : null;
  }

  async mkdir() {}

  async unlink(path: string) {
    if (!this.files.delete(path)) throw new Error('ENOENT: no such file');
  }

  async moveFile(from: string, to: string) {
    if (!this.files.has(from)) throw new Error('ENOENT');
    if (this.files.has(to)) throw new Error('EEXIST: destination exists');
    this.files.set(to, this.files.get(from)!);
    this.files.delete(from);
  }

  downloadFile(options: {
    fromUrl: string;
    toFile: string;
    onProgress: (bytesWritten: number) => void;
  }) {
    const jobId = this.nextJobId++;
    const name = nameOfUrl(options.fromUrl);
    this.started.push(name);
    const promise = new Promise<{ statusCode: number; bytesWritten: number }>(
      (resolve, reject) => {
        this.active.set(jobId, {
          jobId,
          url: options.fromUrl,
          name,
          toFile: options.toFile,
          onProgress: options.onProgress,
          resolve,
          reject,
        });
      },
    );
    this.maxConcurrent = Math.max(this.maxConcurrent, this.active.size);
    const auto = this.respond?.(name);
    if (auto !== undefined) {
      Promise.resolve().then(() => this.settle(jobId, auto));
    }
    return { jobId, promise };
  }

  /** Settles the open download of `name`. */
  complete(name: string, response: Response = {}) {
    const download = [...this.active.values()].find(d => d.name === name);
    if (!download) throw new Error(`No active download for ${name}`);
    this.settle(download.jobId, response);
  }

  completeAll(response: Response = {}) {
    for (const jobId of [...this.active.keys()]) this.settle(jobId, response);
  }

  stopDownload(jobId: number) {
    const download = this.active.get(jobId);
    if (!download) return;
    this.active.delete(jobId);
    this.stopped.push(download.name);
    download.reject(new Error('Download has been aborted'));
  }

  async getFreeSpace() {
    return this.freeSpace;
  }

  private settle(jobId: number, response: Response) {
    const download = this.active.get(jobId);
    if (!download) return;
    this.active.delete(jobId);
    if (response instanceof Error) {
      download.reject(response);
      return;
    }
    const status = response.status ?? 200;
    const size = response.size ?? 1000;
    // Like the real thing, error bodies are written to the file too.
    this.files.set(download.toFile, size);
    download.onProgress(size);
    download.resolve({ statusCode: status, bytesWritten: size });
  }
}

export class MemoryStore implements KeyValueStore {
  values = new Map<string, string | boolean>();
  getString(key: string) {
    const value = this.values.get(key);
    return typeof value === 'string' ? value : undefined;
  }
  setString(key: string, value: string) {
    this.values.set(key, value);
  }
  getBoolean(key: string) {
    const value = this.values.get(key);
    return typeof value === 'boolean' ? value : undefined;
  }
  setBoolean(key: string, value: boolean) {
    this.values.set(key, value);
  }
}

/** Lets pending promise chains (several awaits deep) run. */
export async function flushAsync(rounds = 20) {
  for (let i = 0; i < rounds; i++) {
    await new Promise<void>(resolve => setImmediate(resolve));
  }
}
