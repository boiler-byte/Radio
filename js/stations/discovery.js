'use strict';

// Entdecken, Filter, Suchergebnisse, Cache und Länderwahl.
const readFilters = function readFilters() {
  const order=els.sort.value;
  const filters={hidebroken:'true',limit:String(PAGE_SIZE),order,reverse:String(!['name','random'].includes(order))};
  if (els.name.value.trim()) filters.name=els.name.value.trim();
  if (els.country.value) filters.countrycode=els.country.value;
  if (els.region.value.trim()) filters.state=els.region.value.trim();
  if (els.genre.value) filters.tag=els.genre.value;
  if (els.language.value) filters.language=els.language.value;
  if (Number(els.bitrate.value)>0) filters.bitrateMin=els.bitrate.value;
  if (els.httpsOnly.checked) filters.is_https='true';
  return filters;
};
const updateFilterSummary = function updateFilterSummary() {
  const country=els.country.value ? displayCountry({countrycode:els.country.value}) : 'Weltweit';
  const region=els.region.value.trim();
  const extra=[Boolean(els.genre.value),Boolean(els.language.value),Number(els.bitrate.value)>0,
    Boolean(els.httpsOnly.checked),Boolean(els.sort.value && els.sort.value!=='clickcount')].filter(Boolean).length;
  els.filterSummary.textContent=[country,region,extra ? `${extra} weitere${extra===1?'r Filter':' Filter'}` : ''].filter(Boolean).join(' · ');
};
const setFiltersExpanded = function setFiltersExpanded(expanded,restoreFocus=false) {
  els.filterOptions.hidden=!expanded;
  els.filterToggle.setAttribute('aria-expanded',String(expanded));
  if (!expanded && restoreFocus) els.filterToggle.focus({preventScroll:true});
};
const updateSortLabel = function updateSortLabel() {
  const map={clickcount:'NACH BELIEBTHEIT',clicktrend:'IM TREND',votes:'NACH BEWERTUNGEN',name:'NAME A–Z',random:'ZUFÄLLIGE REIHENFOLGE'};
  els.sortLabel.textContent=map[els.sort.value] || 'NACH BELIEBTHEIT';
};
const isDefaultDiscovery = function isDefaultDiscovery(filters) {
  return filters.countrycode==='DE' && filters.state==='Mecklenburg-Vorpommern' &&
    filters.order==='clickcount' && !filters.name && !filters.tag && !filters.language &&
    !filters.bitrateMin && !filters.is_https;
};
const validDiscoveryCache = function validDiscoveryCache(record) {
  return record?.id===DEFAULT_DISCOVERY_ID && Array.isArray(record.stations) &&
    Number.isFinite(record.savedAt) && Number.isSafeInteger(record.nextOffset) &&
    record.nextOffset>=0 && typeof record.hasMore==='boolean';
};
const displayDiscoveryCache = function displayDiscoveryCache(record) {
  stations=record.stations.map(normalizeStation).filter(s=>s.stationuuid && (s.url_resolved || s.url));
  nextOffset=record.nextOffset;
  hasMore=record.hasMore;
  defaultCacheSavedAt=record.savedAt;
  discoveryFromCache=true;
  discoveryLoaded=true;
  isLoading=false;
  renderDiscovery();
  if (!stations.length) showSearchMessage('Keine Sender auf dieser Frequenz.','Passe die Filter an oder aktualisiere das lokale Senderverzeichnis.');
  // A local result does not prove that the API is currently reachable.
  if (els.apiStatus.dataset.status!=='online') setApiStatus(navigator.onLine===false?'offline':'idle','Sender lokal gespeichert');
};
const searchStations = async function searchStations(reset=true,forceRefresh=false) {
  updateFilterSummary();
  if (!menuOpen || activeTab!=='discover') {
    if (reset) discoverySearchPending=true;
    return;
  }
  const filters=readFilters();
  const key=JSON.stringify(filters);
  const useCache=isDefaultDiscovery(filters);
  if (!reset && discoveryKey!==key) return searchStations(true);
  if (reset) { discoverySearchPending=false; clearTimeout(debounceTimer); }
  if (!reset && (isLoading || !hasMore)) return;
  if (searchAbort) searchAbort.abort();
  const controller=new AbortController(); searchAbort=controller;
  const sequence=++searchSequence;
  isLoading=true;
  updateSortLabel();
  els.refreshDiscovery.hidden=!useCache;
  els.refreshDiscovery.disabled=true;
  const offset=reset ? 0 : nextOffset;
  if (reset) {
    discoveryKey=key; nextOffset=0; defaultCacheSavedAt=0;
    discoveryFromCache=false; stations=[]; hasMore=false;
    showLoadingCards();
  }
  els.loadMore.disabled=true;
  els.loadMore.textContent='Lade Sender ...';
  let cached=null;
  try {
    if (reset && useCache) {
      // On startup the restored menu may open before IndexedDB has opened.
      await databaseReady;
      if (sequence!==searchSequence || controller.signal.aborted) return;
      cached=await readDiscoveryCache();
      if (sequence!==searchSequence || controller.signal.aborted) return;
      if (!validDiscoveryCache(cached)) cached=null;
      const fresh=cached && Date.now()-cached.savedAt<DISCOVERY_TTL;
      if (cached && ((!forceRefresh && fresh) || navigator.onLine===false)) {
        displayDiscoveryCache(cached);
        return;
      }
    }
    const response=await apiGet('stations/search',{...filters,offset:String(offset)},controller.signal);
    if (sequence!==searchSequence || controller.signal.aborted) return;
    if (!Array.isArray(response)) throw new Error('Ungültiges API-Ergebnis');
    const received=response.map(normalizeStation).filter(s=>s.stationuuid && (s.url_resolved || s.url));
    const ids=new Set(stations.map(s=>s.stationuuid));
    stations.push(...received.filter(s => !ids.has(s.stationuuid) && ids.add(s.stationuuid)));
    nextOffset=offset+response.length;
    hasMore=response.length===PAGE_SIZE;
    discoveryLoaded=true;
    isLoading=false;
    if (useCache) {
      if (reset || !defaultCacheSavedAt) defaultCacheSavedAt=Date.now();
      // Store the entire loaded default result, including pagination. Keep
      // the first-page timestamp so loading another page cannot extend TTL.
      void saveDiscoveryCache({id:DEFAULT_DISCOVERY_ID,savedAt:defaultCacheSavedAt,
        stations:[...stations],nextOffset,hasMore});
    }
    renderDiscovery();
    if (!stations.length) showSearchMessage('Keine Sender auf dieser Frequenz.','Passe Land, Region oder weitere Filter an. Mit „Filter zurücksetzen“ gelangst du wieder nach Mecklenburg-Vorpommern.');
  } catch (error) {
    if (sequence!==searchSequence || controller.signal.aborted) return;
    isLoading=false;
    discoveryLoaded=true;
    if (reset && cached) {
      displayDiscoveryCache(cached);
      return;
    }
    if (reset) {
      hasMore=false;
      els.resultsLabel.textContent='Keine Verbindung zum Senderverzeichnis';
      showSearchMessage('Das Signal ist gerade schwach.','Die Sendersuche benötigt eine Internetverbindung. Gespeicherte Favoriten bleiben in der App sichtbar.',true);
    } else {
      renderDiscovery();
      showToast('Weitere Sender konnten nicht geladen werden.',true);
    }
  } finally {
    if (sequence===searchSequence) {
      isLoading=false;
      els.loadMore.disabled=false;
      els.loadMore.textContent='Mehr Sender laden';
      els.refreshDiscovery.disabled=false;
    }
  }
};
const scheduleSearch = function scheduleSearch() {
  updateFilterSummary();
  clearTimeout(debounceTimer);
  debounceTimer=setTimeout(()=>void searchStations(true),460);
};

const loadCountries = async function loadCountries() {
  if (countriesLoaded || countriesLoading || navigator.onLine===false) return;
  countriesLoading=true;
  try {
    const codes=await apiGet('countrycodes',{order:'stationcount',reverse:'true',hidebroken:'true',limit:'300'});
    if (!Array.isArray(codes)) return;
    const selected=els.country.value;
    const supportedCodes=[...new Set(codes.map(c=>String(c.name||'').toUpperCase()).filter(c=>/^[A-Z]{2}$/.test(c)))];
    if (!supportedCodes.includes('DE')) supportedCodes.push('DE');
    const regionNames=displayNames || {of:(code)=>code};
    supportedCodes.sort((a,b)=>regionNames.of(a).localeCompare(regionNames.of(b),'de'));
    const fragment=document.createDocumentFragment();
    const world=new Option('Ganze Welt',''); fragment.appendChild(world);
    supportedCodes.forEach(code=>fragment.appendChild(new Option(regionNames.of(code),code)));
    els.country.replaceChildren(fragment);
    els.country.value=selected;
    countriesLoaded=true;
  } catch { /* Static choices remain available if country discovery fails. */ }
  finally { countriesLoading=false; }
};

const bindDiscovery = function bindDiscovery() {
  els.filterToggle.addEventListener('click',()=>setFiltersExpanded(els.filterOptions.hidden));
  els.filterDone.addEventListener('click',()=>setFiltersExpanded(false,true));
  els.searchForm.addEventListener('keydown',event=>{
    if (event.key==='Escape' && !els.filterOptions.hidden) {
      event.preventDefault(); setFiltersExpanded(false,true);
    }
  });
  els.name.addEventListener('input',scheduleSearch);
  els.region.addEventListener('input',scheduleSearch);
  [els.genre,els.language,els.sort,els.bitrate,els.httpsOnly].forEach(input=>input.addEventListener('change',()=>{
    clearTimeout(debounceTimer); void searchStations(true);
  }));
  els.country.addEventListener('change',()=>{
    // Clear the German state whenever the country changes; worldwide really means worldwide.
    els.region.value='';
    clearTimeout(debounceTimer); void searchStations(true);
  });
  els.searchForm.addEventListener('submit',event=>{
    event.preventDefault(); clearTimeout(debounceTimer); void searchStations(true);
  });
  $('reset-filters').addEventListener('click',()=>{
    els.searchForm.reset();
    els.country.value='DE'; els.region.value='Mecklenburg-Vorpommern';
    els.genre.value=''; els.language.value=''; els.bitrate.value='0';
    els.name.value=''; els.sort.value='clickcount'; els.httpsOnly.checked=false;
    clearTimeout(debounceTimer); void searchStations(true);
  });
  els.loadMore.addEventListener('click',()=>void searchStations(false));
  els.refreshDiscovery.addEventListener('click',()=>void searchStations(true,true));
  // The static German/default country options need no API call on startup.
  // Only fetch the full list if the country selector is actually used.
  els.country.addEventListener('focus',()=>void loadCountries());
};
