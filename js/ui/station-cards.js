'use strict';

// Senderkarten, Presets, Listen und Wiedergabeanzeigen.
const makeStationCard = function makeStationCard(station, isFavoriteCard=false) {
  const card=document.createElement('article');
  card.className='station-card';
  card.dataset.stationId=station.stationuuid;
  card.tabIndex=0;
  card.setAttribute('aria-label',`${station.name}, Player öffnen${isFavoriteCard ? ', Favorit verschieben mit Alt und Pfeiltasten' : ''}`);
  card.addEventListener('click',event=>{
    if (event.defaultPrevented || event.target.closest('button,a,input,select,textarea')) return;
    openStationPlayer(station);
  });
  card.addEventListener('keydown',event=>{
    if (event.target!==card || event.altKey || event.ctrlKey || event.metaKey || !['Enter',' '].includes(event.key)) return;
    event.preventDefault();
    if (!event.repeat) openStationPlayer(station);
  });
  const saved=favoriteMap.has(station.stationuuid);
  if (!isFavoriteCard && saved) card.classList.add('is-favorite');
  if (isFavoriteCard) {
    card.classList.add('sortable-favorite');
    card.addEventListener('keydown',event=>{
      if (event.target!==card || !event.altKey || !['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) return;
      event.preventDefault();
      const index=orderedFavorites().findIndex(item=>item.stationuuid===station.stationuuid);
      const columns=getComputedStyle(els.favoritesGrid).gridTemplateColumns.split(' ').length;
      const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns}[event.key];
      moveFavoriteTo(station.stationuuid,index+delta,true);
    });
  }
  if (currentStation?.stationuuid===station.stationuuid) card.classList.add('is-current');
  const top=document.createElement('div'); top.className='card-top';
  top.appendChild(makeArtwork(station));
  const main=document.createElement('div'); main.className='card-main';
  const name=document.createElement('h3'); name.className='station-name'; name.textContent=station.name;
  const place=document.createElement('div'); place.className='station-place'; place.textContent=displayPlace(station);
  const tags=document.createElement('div'); tags.className='station-tags';
  const tagText=document.createElement('span'); tagText.textContent=shortTag(station);
  const tagDot=document.createElement('span'); tagDot.className='mini-dot';
  const category=document.createElement('span'); category.textContent=station.codec || 'RADIO';
  tags.append(tagText,tagDot,category);
  main.append(name,place,tags);
  if (isFavoriteCard) {
    const edit=document.createElement('button');
    edit.type='button'; edit.className='preset-label-edit';
    updateLabelEditButton(edit,station);
    edit.addEventListener('click',()=>openLabelEditor(station.stationuuid,edit));
    main.appendChild(edit);
  }
  if (!isFavoriteCard) {
    const marker=document.createElement('span');
    marker.className='favorite-marker'; marker.textContent='Favorit'; marker.hidden=!saved;
    main.appendChild(marker);
  }
  top.appendChild(main);
  if (!isFavoriteCard) {
    const favorite=document.createElement('button');
    favorite.className='favorite-btn'; favorite.type='button'; favorite.innerHTML=ICONS.heart;
    setFavoriteButton(favorite,station.name,saved);
    favorite.addEventListener('click',()=>void toggleFavorite(station));
    top.appendChild(favorite);
  }
  const bottom=document.createElement('div'); bottom.className='card-bottom';
  const detail=document.createElement('div'); detail.className='card-detail';
  const detailLeft=document.createElement('span');
  detailLeft.textContent=station.bitrate ? `${station.bitrate} KBIT/S` : 'LIVE STREAM';
  detail.appendChild(detailLeft);
  if (station.clickcount > 0) {
    const dot=document.createElement('span'); dot.className='mini-dot'; detail.appendChild(dot);
    const clicks=document.createElement('span');
    clicks.textContent=`${new Intl.NumberFormat('de-DE',{notation:'compact',maximumFractionDigits:1}).format(station.clickcount)} CLICKS`;
    detail.appendChild(clicks);
  }
  const play=document.createElement('button'); play.type='button'; play.className='card-play';
  setCardPlayback(card,play,station);
  play.addEventListener('click',()=>toggleStation(station));
  bottom.append(detail,play); card.append(top,bottom);
  return card;
};
const setFavoriteButton = function setFavoriteButton(button,name,saved) {
  button.setAttribute('aria-pressed',String(saved));
  button.setAttribute('aria-label',saved ? `${name} aus Favoriten entfernen` : `${name} zu Favoriten hinzufügen`);
  button.title=saved ? 'Favorit entfernen' : 'Favorit speichern';
};
const syncPlayerFavorite = function syncPlayerFavorite() {
  const station=currentStation;
  const id=station?.stationuuid;
  setFavoriteButton(els.playerFavorite,station?.name || 'Sender',Boolean(id && favoriteMap.has(id)));
  els.playerFavorite.disabled=!id || favoriteChanges.has(id);
};
const syncDiscoveryFavorites = function syncDiscoveryFavorites() {
  for (const card of els.discoverGrid.children) {
    const marker=card.querySelector('.favorite-marker');
    const button=card.querySelector('.favorite-btn');
    if (!marker || !button) continue;
    const saved=favoriteMap.has(card.dataset.stationId);
    card.classList.toggle('is-favorite',saved);
    marker.hidden=!saved;
    setFavoriteButton(button,card.querySelector('.station-name').textContent,saved);
  }
};
const setCardPlayback = function setCardPlayback(card,button,station) {
  const selected=currentStation?.stationuuid===station.stationuuid;
  const active=selected && playbackRequested;
  card.classList.toggle('is-current',selected);
  const label=active ? (lastAudioState==='playing' ? 'On Air' : 'Verbinden') : 'Hören';
  button.innerHTML=(active ? ICONS.pause : ICONS.play)+`<span>${label}</span>`;
  button.setAttribute('aria-label',`${station.name} ${active ? 'pausieren' : 'abspielen'}`);
};
const syncPlaybackControls = function syncPlaybackControls() {
  for (const button of els.favoritePresets.querySelectorAll('button')) {
    const station=favoriteMap.get(button.dataset.stationId);
    if (!station) continue;
    const active=playbackRequested && currentStation?.stationuuid===station.stationuuid;
    button.setAttribute('aria-pressed',String(active));
    button.setAttribute('aria-label',`${station.name} ${active ? 'pausieren' : 'abspielen'}`);
  }
  for (const card of [...els.favoritesGrid.children,...els.discoverGrid.children]) {
    const button=card.querySelector('.card-play');
    const station=favoriteMap.get(card.dataset.stationId) || stations.find(item=>item.stationuuid===card.dataset.stationId);
    if (button && station) setCardPlayback(card,button,station);
  }
};
const renderFavoritePresets = function renderFavoritePresets(items) {
  const strip=els.favoritePresets;
  items=items.slice(0,presetCount);
  strip.querySelector('.preset-empty')?.remove();
  if (!items.length) {
    strip.replaceChildren();
    const empty=document.createElement('button');
    empty.type='button'; empty.className='preset-empty';
    empty.textContent='Keine Favoriten';
    empty.setAttribute('aria-label','Keine Favoriten – Sender entdecken');
    empty.addEventListener('click',()=>{ setTab('discover'); });
    strip.appendChild(empty);
    return;
  }
  const existing=new Map([...strip.children].map(button=>[button.dataset.stationId,button]));
  const ids=new Set(items.map(station=>station.stationuuid));
  for (const [id,button] of existing) {
    if (!ids.has(id)) { button.remove(); existing.delete(id); }
  }
  items.forEach((station,index)=>{
    let button=existing.get(station.stationuuid);
    if (!button) {
      button=document.createElement('button');
      button.type='button'; button.className='preset-button';
      button.dataset.stationId=station.stationuuid;
      const label=document.createElement('span'); label.className='preset-label';
      button.appendChild(label);
      button.addEventListener('click',()=>{
        const latest=favoriteMap.get(button.dataset.stationId);
        if (latest) { pressPreset(button); toggleStation(latest); }
      });
      button.addEventListener('animationend',()=>button.classList.remove('key-strike'));
    }
    const label=button.firstElementChild;
    label.textContent=presetLabel(station);
    button.classList.toggle('long-label',[...label.textContent].length>6);
    button.title=station.name;
    const active=playbackRequested && currentStation?.stationuuid===station.stationuuid;
    button.setAttribute('aria-label',`${station.name} ${active ? 'pausieren' : 'abspielen'}`);
    button.setAttribute('aria-pressed',String(active));
    if (strip.children[index]!==button) strip.insertBefore(button,strip.children[index] || null);
  });
};
const renderFavorites = function renderFavorites() {
  const items=orderedFavorites();
  els.favoritesCount.textContent=String(items.length).padStart(2,'0');
  els.favoritesEmpty.hidden=items.length>0;
  els.favoritesGrid.hidden=items.length===0;
  // Do not destroy a card while the pointer is holding it.
  if (!drag && !dragCandidate) {
    els.favoritesGrid.replaceChildren(...items.map(item=>makeStationCard(item,true)));
    favoritesRenderPending=false;
  } else favoritesRenderPending=true;
  renderFavoritePresets(items);
};

const renderDiscovery = function renderDiscovery() {
  els.discoverGrid.replaceChildren(...stations.map(item=>makeStationCard(item)));
  els.resultsLabel.textContent=stations.length ? `${stations.length} Sender geladen${discoveryFromCache ? ' · lokal gespeichert' : ''}${hasMore ? ' · weitere verfügbar' : ''}` : (discoveryLoaded ? 'Keine Sender gefunden' : 'Bereit zum Suchen');
  els.loadMore.hidden=!hasMore || !stations.length;
  els.loadMore.disabled=isLoading;
};
const renderAllCards = function renderAllCards() {
  renderFavorites();
  if (discoveryLoaded && !isLoading && stations.length) {
    // Preserve the heart button's keyboard focus when a favorite changes.
    const focused=document.activeElement;
    const focusedCard=focused?.closest?.('.station-card');
    const focusedId=focused?.classList.contains('favorite-btn') && focusedCard && focusedCard.parentElement===els.discoverGrid ? focusedCard.dataset.stationId : null;
    renderDiscovery();
    if (focusedId) [...els.discoverGrid.children].find(card=>card.dataset.stationId===focusedId)?.querySelector('.favorite-btn')?.focus({preventScroll:true});
  } else syncDiscoveryFavorites();
  syncPlayerFavorite();
  if (currentStation) updatePlayerArtwork();
};
const showLoadingCards = function showLoadingCards() {
  els.discoverGrid.replaceChildren();
  const grid=document.createElement('div'); grid.className='station-grid loading-grid';
  for (let i=0;i<6;i++) {
    const card=document.createElement('div'); card.className='station-card';
    card.innerHTML='<div class="card-top"><div class="skeleton skeleton-art"></div><div class="skeleton-lines"><div class="skeleton skeleton-line"></div><div class="skeleton skeleton-line short"></div></div></div><div class="skeleton skeleton-line short" style="margin-top:22px"></div>';
    grid.appendChild(card);
  }
  // Parent already has station-grid layout: use the skeleton cards directly.
  els.discoverGrid.replaceChildren(...grid.children);
  els.resultsLabel.textContent='Suche nach Sendern ...';
  els.loadMore.hidden=true;
};
const showSearchMessage = function showSearchMessage(title,message, retry=false) {
  els.discoverGrid.replaceChildren();
  const info=document.createElement('div'); info.className='info-block'; info.style.gridColumn='1 / -1';
  info.innerHTML=ICONS.signal;
  const h=document.createElement('h3'); h.textContent=title;
  const p=document.createElement('p'); p.textContent=message;
  info.append(h,p);
  if (retry) {
    const btn=document.createElement('button'); btn.type='button'; btn.className='primary-button'; btn.textContent='Erneut versuchen';
    btn.addEventListener('click',()=>void searchStations(true)); info.appendChild(btn);
  }
  els.discoverGrid.appendChild(info);
  els.loadMore.hidden=true;
};
