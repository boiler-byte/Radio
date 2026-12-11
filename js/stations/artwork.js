'use strict';

// Senderlogos, Fallback-Grafiken und Blob-URLs.
const updateArtworkUrl = function updateArtworkUrl(id, blob) {
  const old = favoriteArtUrls.get(id);
  if (old) URL.revokeObjectURL(old);
  if (blob instanceof Blob && blob.size) favoriteArtUrls.set(id, URL.createObjectURL(blob));
  else favoriteArtUrls.delete(id);
};

const canvasToBlob = function canvasToBlob(canvas) {
  return new Promise(resolve => {
    canvas.toBlob(blob => {
      if (blob) return resolve(blob);
      canvas.toBlob(fallback => resolve(fallback), 'image/png');
    }, 'image/webp', .74);
  });
};
const makeFallbackArtwork = async function makeFallbackArtwork(station) {
  const canvas = document.createElement('canvas');
  canvas.width = 250; canvas.height = 250;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new Blob([], {type:'image/png'});
  const hue = Array.from(station.name).reduce((acc,c) => acc + c.codePointAt(0), 0) % 35;
  const grad = ctx.createLinearGradient(0, 0, 250, 250);
  grad.addColorStop(0, `hsl(${29 + hue}, 24%, 28%)`);
  grad.addColorStop(1, 'hsl(21, 31%, 13%)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 250, 250);
  ctx.strokeStyle = 'rgba(236,201,143,.30)'; ctx.lineWidth=2;
  ctx.beginPath(); ctx.arc(125,125,100,0,Math.PI*2); ctx.stroke();
  ctx.setLineDash([4,8]); ctx.beginPath(); ctx.arc(125,125,80,0,Math.PI*2); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle='#F0DFC2'; ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.font='normal 76px Georgia, serif'; ctx.fillText(initials(station),125,122);
  ctx.font='12px monospace'; ctx.fillText('R A D I O',125,192);
  return canvasToBlob(canvas);
};
const loadAndCompressLogo = async function loadAndCompressLogo(sourceUrl) {
  const url = safeUrl(sourceUrl);
  if (!url) throw new Error('Kein Logo');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6500);
  try {
    const response = await fetch(url, {signal:controller.signal,mode:'cors',credentials:'omit'});
    if (!response.ok) throw new Error('Logo nicht verfügbar');
    const size = Number(response.headers.get('content-length'));
    if (size > 3_000_000) throw new Error('Logo zu groß');
    const original = await response.blob();
    if (!original.size || original.size > 3_000_000) throw new Error('Logo nicht nutzbar');
    if (original.type && !original.type.startsWith('image/')) throw new Error('Kein Bild');
    const blobUrl = URL.createObjectURL(original);
    try {
      const image = new Image();
      image.src = blobUrl;
      await image.decode();
      if (!image.naturalWidth || !image.naturalHeight) throw new Error('Bild defekt');
      const scale = Math.min(1, 250 / image.naturalWidth, 250 / image.naturalHeight);
      const width = Math.max(1,Math.round(image.naturalWidth * scale));
      const height = Math.max(1,Math.round(image.naturalHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width=width; canvas.height=height;
      const ctx=canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas nicht verfügbar');
      ctx.imageSmoothingEnabled=true;
      ctx.imageSmoothingQuality='high';
      ctx.drawImage(image,0,0,width,height);
      const compressed = await canvasToBlob(canvas);
      if (!compressed || !compressed.size) throw new Error('Bildkonvertierung fehlgeschlagen');
      return compressed;
    } finally { URL.revokeObjectURL(blobUrl); }
  } finally { clearTimeout(timeout); }
};
const improveFavoriteLogo = async function improveFavoriteLogo(record) {
  if (!safeUrl(record.favicon) || record.artworkKind==='logo' || navigator.onLine===false) return;
  if (Date.now()-(record.artworkCheckedAt||0)<LOGO_RETRY_TTL) return;
  let compressed=null;
  try { compressed=await loadAndCompressLogo(record.favicon); }
  catch { /* The original URL stays available for ordinary image display. */ }
  const current=favoriteMap.get(record.stationuuid);
  if (!current || current.savedAt!==record.savedAt || current.favicon!==record.favicon) return;
  const upgraded={...current,artworkCheckedAt:Date.now()};
  if (compressed) {
    upgraded.artworkBlob=compressed;
    upgraded.artworkKind='logo';
    updateArtworkUrl(record.stationuuid,compressed);
  }
  favoriteMap.set(record.stationuuid,upgraded);
  try { await saveFavorite(upgraded); } catch { /* Keep the image for this session. */ }
  if (compressed) {
    renderAllCards();
    if (currentStation?.stationuuid===record.stationuuid) setMediaSession(currentStation);
  }
};
const upgradeExistingLogos = async function upgradeExistingLogos(items) {
  // Limit concurrent requests while migrating older saved favorites.
  const queue=items.filter(item=>item.artworkKind!=='logo' && safeUrl(item.favicon));
  const worker=async()=>{ while (queue.length) await improveFavoriteLogo(queue.shift()); };
  await Promise.all([worker(),worker()]);
};

const artworkSources = function artworkSources(station,useCached=true) {
  const saved=useCached ? favoriteMap.get(station.stationuuid) : null;
  const cached=useCached ? favoriteArtUrls.get(station.stationuuid) : null;
  const remote=safeUrl(saved?.favicon || station.favicon);
  // Never replace a visible original logo with a temporary generated image.
  // Legacy blobs may be original artwork or fallback artwork; prefer their
  // original URL online until their format can be migrated.
  const candidates=saved?.artworkKind==='logo' || navigator.onLine===false
    ? [cached,remote] : [remote,cached];
  return [...new Set(candidates.filter(Boolean))];
};
const appendStationImage = function appendStationImage(container,sources,className='',lazy=true) {
  if (!sources.length) return;
  const img=document.createElement('img');
  img.className=className; img.loading=lazy?'lazy':'eager'; img.decoding='async'; img.alt='';
  img.referrerPolicy='no-referrer'; img.draggable=false;
  let index=0;
  img.addEventListener('error',()=>{
    if (++index<sources.length) img.src=sources[index];
    else img.classList.add('image-error');
  });
  img.src=sources[0];
  container.appendChild(img);
};
const makeArtwork = function makeArtwork(station, useCached = true) {
  const art=document.createElement('div');
  art.className='art';
  const letters=document.createElement('span');
  letters.className='art-letters'; letters.textContent=initials(station);
  art.appendChild(letters);
  appendStationImage(art,artworkSources(station,useCached));
  return art;
};
