'use strict';

// IndexedDB-Zugriff für Favoriten und Discovery-Cache.
// IndexedDB stores station metadata AND a small image Blob. No base64 image strings.
const openDatabase = function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) { reject(new Error('IndexedDB nicht unterstützt')); return; }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE)) {
        const store = database.createObjectStore(STORE, {keyPath:'stationuuid'});
        store.createIndex('savedAt','savedAt');
      }
      if (!database.objectStoreNames.contains(DISCOVERY_STORE)) {
        database.createObjectStore(DISCOVERY_STORE, {keyPath:'id'});
      }
    };
    request.onsuccess = () => {
      const database=request.result;
      database.onversionchange=()=>{ database.close(); if (db===database) db=null; };
      resolve(database);
    };
    request.onerror = () => reject(request.error || new Error('Speicherfehler'));
    request.onblocked = () => reject(new Error('IndexedDB ist blockiert'));
  });
};
const idbRequest = function idbRequest(type, operation, storeName=STORE) {
  if (!db) return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, type);
    const request = operation(tx.objectStore(storeName));
    tx.oncomplete = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Datenbankfehler'));
    tx.onabort = () => reject(tx.error || new Error('Transaktion abgebrochen'));
  });
};
const saveFavorite = function saveFavorite(record) { return idbRequest('readwrite', store => store.put(record)); };
const deleteFavorite = function deleteFavorite(id) { return idbRequest('readwrite', store => store.delete(id)); };
const allFavorites = function allFavorites() { return idbRequest('readonly', store => store.getAll()); };
const readDiscoveryCache = function readDiscoveryCache() {
  return idbRequest('readonly',store=>store.get(DEFAULT_DISCOVERY_ID),DISCOVERY_STORE).catch(()=>null);
};
const saveDiscoveryCache = function saveDiscoveryCache(record) {
  return idbRequest('readwrite',store=>store.put(record),DISCOVERY_STORE).catch(()=>null);
};
