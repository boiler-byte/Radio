'use strict';

// Einstiegspunkt: Ereignisse verbinden, Daten laden und Menü wiederherstellen.
const initialize = async function initialize() {
  try {
    db=await openDatabase();
    const rows=await allFavorites();
    for (const row of (rows || [])) {
      if (!row.stationuuid) continue;
      favoriteMap.set(row.stationuuid,row);
      updateArtworkUrl(row.stationuuid,row.artworkBlob);
    }
    const changed=assignFavoritePositions(orderedFavorites());
    await persistFavoritePositions(changed);
    renderAllCards();
  } catch {
    renderAllCards();
    showToast('IndexedDB ist hier nicht verfügbar. Favoriten bleiben nur bis zum Neuladen erhalten.',true);
  }
  // Migration runs in the background of this page, not before cached search.
  void upgradeExistingLogos(orderedFavorites());
};

// Alle Fachskripte sind bereits geladen. Die Startreihenfolge entspricht v24.
bindPwa();
bindSpectrumLifecycle();
bindInfoDialog();
bindElapsedClock();
bindLabelEditor();
bindPresetCount();
bindSorting();
bindMenu();
bindVolume();
bindDiscovery();
bindPlayer();
bindRecoveryEvents();
bindDiagnostics();

diagnose('Radio v28 gestartet ('+(navigator.onLine===false?'offline':'online')+')');
document.addEventListener('keydown',event=>{
  if (event.defaultPrevented || event.code!=='Space' || !currentStation || event.repeat || drag || els.radioInfo.hasAttribute('open') || els.labelDialog.open) return;
  if (document.activeElement===els.volumeDial || ['INPUT','SELECT','TEXTAREA','BUTTON'].includes(document.activeElement?.tagName)) return;
  event.preventDefault(); togglePlayback();
});

window.addEventListener('pagehide',event=>{
  if (event.persisted) return;
  for (const url of favoriteArtUrls.values()) URL.revokeObjectURL(url);
});
databaseReady=initialize();
setTab(restoreTab(),readSettings().menuOpen ?? (readSettings().activeTab!==null));
