'use strict';

// Favoriten, Reihenfolge und Speicherung.
const orderedFavorites = function orderedFavorites() {
  return [...favoriteMap.values()].sort((a,b)=>{
    const ap=Number.isSafeInteger(a.position) && a.position>=0 ? a.position : Infinity;
    const bp=Number.isSafeInteger(b.position) && b.position>=0 ? b.position : Infinity;
    if (ap!==bp) return ap<bp ? -1 : 1;
    const time=(Number(b.savedAt)||0)-(Number(a.savedAt)||0);
    return time || (a.stationuuid<b.stationuuid ? -1 : a.stationuuid>b.stationuuid ? 1 : 0);
  });
};
const persistFavoritePositions = function persistFavoritePositions(records) {
  if (!db || !records.length) return Promise.resolve();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(STORE,'readwrite'), store=tx.objectStore(STORE);
    tx.oncomplete=resolve;
    tx.onabort=()=>reject(tx.error || new Error('Sortierung nicht gespeichert'));
    tx.onerror=()=>reject(tx.error || new Error('Sortierung nicht gespeichert'));
    for (const record of records) store.put(record);
  });
};
const assignFavoritePositions = function assignFavoritePositions(items) {
  const changed=[];
  items.forEach((record,position)=>{
    if (record.position===position) return;
    const updated={...record,position};
    favoriteMap.set(record.stationuuid,updated); changed.push(updated);
  });
  return changed;
};
const moveFavoriteTo = function moveFavoriteTo(id, targetIndex, focus=false) {
  const items=orderedFavorites();
  const from=items.findIndex(item=>item.stationuuid===id);
  if (from<0 || !Number.isInteger(targetIndex)) return false;
  const to=Math.max(0,Math.min(items.length-1,targetIndex));
  if (from===to) return false;
  items.splice(to,0,items.splice(from,1)[0]);
  const changed=assignFavoritePositions(items);
  void persistFavoritePositions(changed).catch(()=>showToast('Sortierung konnte nicht dauerhaft gespeichert werden.',true));
  renderFavorites();
  els.favoriteHint.textContent=`${items[to].name}: Position ${to+1} von ${items.length}.`;
  if (focus) [...els.favoritesGrid.children].find(card=>card.dataset.stationId===id)?.focus({preventScroll:true});
  return true;
};

const toggleFavorite = async function toggleFavorite(station) {
  const id = station.stationuuid;
  if (!id) { showToast('Dieser Sender hat keine gültige ID.',true); return; }
  if (favoriteChanges.has(id)) return;
  favoriteChanges.add(id);
  syncPlayerFavorite();
  try {
    if (favoriteMap.has(id)) {
      favoriteMap.delete(id);
      updateArtworkUrl(id,null);
      try { await deleteFavorite(id); } catch { showToast('Favorit konnte nicht aus IndexedDB entfernt werden.',true); }
      showToast('Aus Favoriten entfernt');
    } else {
      const artworkBlob=await makeFallbackArtwork(station);
      if (favoriteMap.has(id)) return;
      const existing=orderedFavorites();
      const position=existing.length ? existing[existing.length-1].position+1 : 0;
      const record = {...normalizeStation(station), savedAt:Date.now(), position, artworkBlob, artworkKind:'fallback', shortLabel:automaticPresetLabel(station)};
      favoriteMap.set(id,record);
      updateArtworkUrl(id,record.artworkBlob);
      try { await saveFavorite(record); } catch { showToast('Favorit nur vorübergehend gespeichert: IndexedDB nicht verfügbar.',true); }
      showToast('Zu Favoriten hinzugefügt');
      void improveFavoriteLogo(record);
    }
  } finally {
    favoriteChanges.delete(id);
    renderAllCards();
  }
};
