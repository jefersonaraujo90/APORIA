export interface StoredCustomMedia {
  key: string;
  mimeType: string;
  fileName: string;
  updatedAt: number;
  blob: Blob;
}

export type CustomMediaKind = 'image' | 'video' | 'model3d' | 'audio';

export interface ResolvedMediaEntry {
  key: string;
  url: string;
  kind: CustomMediaKind;
  fileName: string;
}

export function getCharacterPortraitMediaKey(charId: string): string {
  return `char_portrait:${charId}`;
}

export function getCharacterGlbMediaKey(charId: string): string {
  return `char_glb:${charId}`;
}

export function getCharacterPhasePortraitMediaKey(charId: string, phaseId: string): string {
  return `char_portrait:${charId}:${phaseId}`;
}

export function getCharacterPhaseGlbMediaKey(charId: string, phaseId: string): string {
  return `char_glb:${charId}:${phaseId}`;
}

export function getEngineCharacterModelVaultKey(charId: string): string {
  return `engine_char_3d:${charId}`;
}

export function getEngineAudioSlotVaultKey(slotId: string): string {
  return `engine_audio:${slotId}`;
}

const DB_NAME = 'aenara_wid_media_vault_v55';
const DB_VERSION = 1;
const STORE_NAME = 'custom_media';

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB indisponível neste navegador.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Erro ao abrir IndexedDB.'));
  });
}

export function classifyMediaKind(mimeType: string, fileName: string): CustomMediaKind {
  const lowerMime = mimeType.toLowerCase();
  if (
    lowerMime === 'model/gltf-binary' ||
    lowerMime === 'model/gltf+json' ||
    /\.(glb|gltf|fbx)$/i.test(fileName)
  ) {
    return 'model3d';
  }
  if (lowerMime.startsWith('audio/') || /\.(wav|ogg|mp3|m4a)$/i.test(fileName)) {
    return 'audio';
  }
  if (lowerMime.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(fileName)) {
    return 'video';
  }
  return 'image';
}

/**
 * Pure helper to determine which currently loaded media keys are no longer visible
 * and must have URL.revokeObjectURL called immediately to free RAM.
 */
export function diffRevokableMediaKeys(
  loadedKeys: readonly string[],
  activeVisibleKeys: readonly string[],
): string[] {
  const keepSet = new Set(activeVisibleKeys);
  return loadedKeys.filter((k) => !keepSet.has(k));
}

/**
 * Revokes ObjectURLs for every entry in `entries` except keys in `keepKeys` (if provided).
 */
export function revokeMediaEntries(
  entries: Record<string, ResolvedMediaEntry>,
  keepKeys?: ReadonlySet<string>,
): number {
  let revoked = 0;
  for (const [key, entry] of Object.entries(entries)) {
    if (keepKeys?.has(key)) continue;
    if (entry?.url && entry.url.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(entry.url);
        revoked += 1;
      } catch {
        // ignore already-revoked URL
      }
    }
  }
  return revoked;
}

export async function saveCustomMedia(key: string, file: File): Promise<ResolvedMediaEntry> {
  const inferredMime =
    file.type ||
    (/\.(glb)$/i.test(file.name)
      ? 'model/gltf-binary'
      : /\.(fbx)$/i.test(file.name)
        ? 'application/octet-stream'
        : /\.(wav)$/i.test(file.name)
          ? 'audio/wav'
          : /\.(ogg)$/i.test(file.name)
            ? 'audio/ogg'
            : /\.(mp3)$/i.test(file.name)
              ? 'audio/mpeg'
              : /\.(mp4|webm)$/i.test(file.name)
                ? 'video/mp4'
                : 'image/png');
  const bytes = await file.arrayBuffer();
  const ownedBlob = new Blob([bytes], { type: inferredMime });

  const db = await openVaultDb();
  const record: StoredCustomMedia = {
    key,
    mimeType: inferredMime,
    fileName: file.name,
    updatedAt: Date.now(),
    blob: ownedBlob,
  };

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Erro ao salvar mídia no IndexedDB.'));
  });
  db.close();

  const url = URL.createObjectURL(record.blob);
  return {
    key,
    url,
    kind: classifyMediaKind(record.mimeType, record.fileName),
    fileName: record.fileName,
  };
}

export async function deleteCustomMedia(key: string): Promise<void> {
  const db = await openVaultDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Erro ao remover mídia do IndexedDB.'));
  });
  db.close();
}

/**
 * Memory-optimized scoped loader: reads ONLY the media keys currently needed on screen
 * so off-screen rooms, NPCs, or ended combats never leak ObjectURLs into RAM.
 */
export async function loadScopedCustomMedia(
  keys: readonly string[],
): Promise<Record<string, ResolvedMediaEntry>> {
  const uniqueKeys = [...new Set(keys.filter((k) => k.length > 0))];
  if (uniqueKeys.length === 0) return {};

  const db = await openVaultDb();
  const out: Record<string, ResolvedMediaEntry> = {};

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    let pending = uniqueKeys.length;

    for (const key of uniqueKeys) {
      const req = store.get(key);
      req.onsuccess = () => {
        const rec = req.result as StoredCustomMedia | undefined;
        if (rec?.key && rec.blob) {
          out[rec.key] = {
            key: rec.key,
            url: URL.createObjectURL(rec.blob),
            kind: classifyMediaKind(rec.mimeType, rec.fileName),
            fileName: rec.fileName,
          };
        }
        pending -= 1;
        if (pending === 0) resolve();
      };
      req.onerror = () => reject(req.error ?? new Error('Erro ao ler mídia escopada do IndexedDB.'));
    }
  });

  db.close();
  return out;
}

export async function loadAllCustomMedia(): Promise<Record<string, ResolvedMediaEntry>> {
  const db = await openVaultDb();
  const records = await new Promise<StoredCustomMedia[]>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => resolve((req.result as StoredCustomMedia[]) ?? []);
    req.onerror = () => reject(req.error ?? new Error('Erro ao ler mídias do IndexedDB.'));
  });
  db.close();

  const out: Record<string, ResolvedMediaEntry> = {};
  for (const rec of records) {
    if (!rec?.key || !rec.blob) continue;
    out[rec.key] = {
      key: rec.key,
      url: URL.createObjectURL(rec.blob),
      kind: classifyMediaKind(rec.mimeType, rec.fileName),
      fileName: rec.fileName,
    };
  }
  return out;
}
