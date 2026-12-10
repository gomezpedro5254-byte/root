/**
 * Attachments (photos / PDFs of bills) live in this browser's IndexedDB:
 * too big for localStorage, and never sent anywhere.
 */

const DB = 'root-fatture-mediche'
const STORE = 'files'
export const MAX_FILE_BYTES = 15 * 1024 * 1024

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  try {
    return await new Promise<T>((resolve, reject) => {
      const t = db.transaction(STORE, mode)
      const req = fn(t.objectStore(STORE))
      t.oncomplete = () => resolve(req.result)
      t.onerror = () => reject(t.error)
      t.onabort = () => reject(t.error)
    })
  } finally {
    db.close()
  }
}

export const putFile = (id: string, blob: Blob) => tx('readwrite', (s) => s.put(blob, id)).then(() => undefined)
export const getFile = (id: string) => tx<Blob | undefined>('readonly', (s) => s.get(id) as IDBRequest<Blob | undefined>)
export const deleteFile = (id: string) => tx('readwrite', (s) => s.delete(id)).then(() => undefined)
export const clearFiles = () => tx('readwrite', (s) => s.clear()).then(() => undefined)

/** Every stored attachment, for the root/ master backup. */
export async function listFiles(): Promise<[string, Blob][]> {
  const keys = await tx<IDBValidKey[]>('readonly', (s) => s.getAllKeys())
  const out: [string, Blob][] = []
  for (const k of keys) {
    const b = typeof k === 'string' ? await getFile(k) : undefined
    if (b instanceof Blob) out.push([k as string, b])
  }
  return out
}
