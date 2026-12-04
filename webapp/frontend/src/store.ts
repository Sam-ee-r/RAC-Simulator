// Runs are kept in the browser's own database (IndexedDB): they are too big for localStorage.
const DB = 'rac-workbench', STORE = 'kv', KEY = 'runs'

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function use<T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode)
      const request = act(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(request.result)
      tx.onerror = tx.onabort = () => reject(tx.error)
    })
  } finally { db.close() }
}

export async function loadRuns<T>(): Promise<T[]> {
  const found = await use('readonly', (s) => s.get(KEY))
  return Array.isArray(found) ? (found as T[]) : []
}

export const saveRuns = <T>(runs: T[]) => use('readwrite', (s) => s.put(runs, KEY))
