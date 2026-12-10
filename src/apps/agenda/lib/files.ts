/**
 * Note images (photos of sheets, handwriting) live in this browser's IndexedDB:
 * too big for localStorage, never sent anywhere. Included in the root/ master backup.
 */

const DB = 'root-agenda'
const STORE = 'files'
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024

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

export const putImage = (id: string, blob: Blob) => tx('readwrite', (s) => s.put(blob, id)).then(() => undefined)
export const getImage = (id: string) => tx<Blob | undefined>('readonly', (s) => s.get(id) as IDBRequest<Blob | undefined>)
export const deleteImage = (id: string) => tx('readwrite', (s) => s.delete(id)).then(() => undefined)
export const clearImages = () => tx('readwrite', (s) => s.clear()).then(() => undefined)

export async function listImages(): Promise<[string, Blob][]> {
  const keys = await tx<IDBValidKey[]>('readonly', (s) => s.getAllKeys())
  const out: [string, Blob][] = []
  for (const k of keys) {
    const b = typeof k === 'string' ? await getImage(k) : undefined
    if (b instanceof Blob) out.push([k as string, b])
  }
  return out
}
