/** Minimal promise wrapper over IndexedDB for the offline queue, workout drafts and local audio. */
export type StoreName = 'queue' | 'drafts' | 'audio';

let dbp: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  return (dbp ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('myfitboss', 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      db.createObjectStore('queue', { keyPath: 'id' });
      db.createObjectStore('drafts', { keyPath: 'key' });
      db.createObjectStore('audio', { keyPath: 'key' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { dbp = null; reject(req.error); };
  }));
}

async function run<T>(store: StoreName, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const req = fn(db.transaction(store, mode).objectStore(store));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export const idb = {
  get: <T>(s: StoreName, key: string) => run<T | undefined>(s, 'readonly', (o) => o.get(key)),
  put: (s: StoreName, value: unknown) => run(s, 'readwrite', (o) => o.put(value)),
  del: (s: StoreName, key: string) => run(s, 'readwrite', (o) => o.delete(key)),
  all: <T>(s: StoreName) => run<T[]>(s, 'readonly', (o) => o.getAll()),
};
