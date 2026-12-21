import { STORAGE_KEYS } from '../../constants/storageKeys';
import { isValidPage } from '../../audio/quranAudioIndex';
import { KeyValueStore } from './types';

/**
 * STORAGE_KEYS.DOWNLOADED_PAGES: the pages whose audio is fully on disk,
 * stored as before ({ "12": true, ... }). The disk is the source of truth;
 * this record is kept in step with it for anything that reads it cheaply.
 */
export class DownloadedPagesRecord {
  constructor(private readonly kv: KeyValueStore) {}

  read(): Set<number> {
    const raw = this.kv.getString(STORAGE_KEYS.DOWNLOADED_PAGES);
    if (!raw) return new Set();
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      return new Set(
        Object.keys(parsed)
          .filter(key => parsed[key])
          .map(Number)
          .filter(isValidPage),
      );
    } catch {
      return new Set();
    }
  }

  write(pages: Iterable<number>) {
    const record: Record<number, true> = {};
    for (const page of pages) record[page] = true;
    this.kv.setString(STORAGE_KEYS.DOWNLOADED_PAGES, JSON.stringify(record));
  }

  add(page: number) {
    const pages = this.read();
    if (pages.has(page)) return;
    pages.add(page);
    this.write(pages);
  }

  remove(pagesToRemove: Iterable<number>) {
    const pages = this.read();
    let changed = false;
    for (const page of pagesToRemove) changed = pages.delete(page) || changed;
    if (changed) this.write(pages);
  }
}
