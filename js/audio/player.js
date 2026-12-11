'use strict';

// Stream- und HLS-Steuerung, Media Session und Medienereignisse.
// One active media element continues across tabs; optional analysis has a direct-playback fallback.
const syncMagicEye = function syncMagicEye() {
  const available=Boolean(currentStation && !els.player.hidden);
  const action=playbackRequested ? 'Wiedergabe pausieren' : 'Wiedergabe starten';
  els.magicEye.disabled=!available;
  els.magicEye.setAttribute('aria-label',action);
  els.magicEye.title='Magic Eye: '+action;
  els.magicEyeLight.classList.toggle('is-live',available && lastAudioState==='playing');
  els.magicEyeLight.classList.toggle('is-paused',available && lastAudioState==='paused');
};
const playerSetState = function playerSetState(next) {
  lastAudioState=next;
  const stateText={loading:'VERBINDEN ...',reconnecting:'VERBINDUNG WIRD ERNEUERT ...',playing:'LIVE AUF SENDUNG',paused:'PAUSIERT',error:'STREAM NICHT VERFÜGBAR',idle:'BEREIT'};
  els.playerStatus.textContent=stateText[next] || 'RADIO';
  els.led.classList.toggle('is-live',next==='playing');
  syncMagicEye();
  syncSpectrum();
  els.playerToggle.innerHTML=playbackRequested ? ICONS.pause : ICONS.play;
  els.playerToggle.setAttribute('aria-label', playbackRequested ? 'Wiedergabe pausieren' : 'Wiedergabe starten');
  syncPlaybackControls();
  if ('mediaSession' in navigator) { try { navigator.mediaSession.playbackState = next==='playing' ? 'playing' : 'paused'; } catch {} }
  if (els.radioInfo.hasAttribute('open')) renderDiagnostics();
};
const pauseStopwatch = function pauseStopwatch() {
  if (playingSince!==null) elapsedMs += Date.now()-playingSince;
  playingSince=null;
  updateElapsed();
};
const resetStopwatch = function resetStopwatch() { elapsedMs=0; playingSince=null; updateElapsed(); };
const closeHls = function closeHls() {
  if (audioHls) { try { audioHls.destroy(); } catch {} audioHls=null; }
};
const updatePlayerArtwork = function updatePlayerArtwork() {
  if (!currentStation) return;
  els.playerArt.replaceWith(makeArtwork(currentStation));
  const newArt=document.querySelector('.player-inner > .art');
  if (newArt) { newArt.id='player-art'; els.playerArt=newArt; }
};
const setMediaSession = function setMediaSession(station) {
  if (!('mediaSession' in navigator)) return;
  try {
    const img=artworkSources(station)[0];
    navigator.mediaSession.metadata=new MediaMetadata({
      title:station.name, artist:'RADIO · LIVE', album:displayPlace(station),
      artwork:img ? [{src:img}] : []
    });
    navigator.mediaSession.setActionHandler('play',()=>void resumeAudio());
    navigator.mediaSession.setActionHandler('pause',pausePlayback);
    navigator.mediaSession.setActionHandler('stop',()=>closePlayer());
  } catch { /* Media Session is optional. */ }
};
const safeStreamUrl = function safeStreamUrl(station) {
  return safeUrl(station.url_resolved) || safeUrl(station.url);
};
const countClick = function countClick(station) {
  if (!station.stationuuid) return;
  // The station-click endpoint is part of the documented Radio Browser API.
  void apiGet('url/'+encodeURIComponent(station.stationuuid)).catch(()=>{});
};
const pausePlayback = function pausePlayback() {
  if (!currentStation) return;
  playbackRequested=false; resetRecovery(); teardownStream();
  diagnose('Wiedergabe manuell pausiert'); playerSetState('paused');
};
const failPlayback = function failPlayback(state,message) {
  playbackRequested=false; resetRecovery(); teardownStream();
  diagnose(state==='paused'?'Browser verlangt erneuten Play-Klick':'Wiedergabe nicht möglich');
  playerSetState(state);
  if (message) showToast(message,true);
};
const resumeAudio = function resumeAudio() {
  if (!currentStation) return;
  if (recoveryPending) return; // A retry is already scheduled; Pause cancels it.
  if (playbackRequested && lastAudioState==='playing' && !els.audio.paused) return;
  const newRequest=!playbackRequested;
  playbackRequested=true;
  if (newRequest) { retryCount=0; diagnose('Wiedergabe angefordert'); }
  if (navigator.onLine===false) { scheduleReconnect('Wiedergabe angefordert – offline'); return; }
  playerSetState('loading');
  if (!streamReady) {
    if (streamStarted) { resumeSpectrumContext(); return; }
    const station=currentStation, url=safeStreamUrl(station);
    if (!url) { failPlayback('error','Für diesen Sender ist keine gültige Stream-URL hinterlegt.'); return; }
    streamStarted=true; armProgressWatch();
    if (newRequest && window.location.protocol==='https:' && url.startsWith('http:')) {
      showToast('Der Sender nutzt HTTP. Viele Browser blockieren diesen Stream auf HTTPS-Seiten.',true);
    }
    prepareSpectrum();
    if (!clickCounted) { clickCounted=true; countClick(station); }
    const generation=streamGeneration;
    diagnose('Stream wird geöffnet ('+(els.audio===analysisAudio?'Web Audio':'direkt')+')');
    resumeSpectrumContext();
    if (generation!==streamGeneration) return;
    void initializeStream(station,url,generation);
    return;
  }
  const audioBeforeResume=els.audio;
  resumeSpectrumContext();
  if (els.audio!==audioBeforeResume) return;
  const attempt=++playAttempt, generation=streamGeneration;
  const onFailure=error=>{
    if (!currentStation || !playbackRequested || attempt!==playAttempt || generation!==streamGeneration) return;
    const blocked=error?.name==='NotAllowedError';
    diagnose('play() fehlgeschlagen: '+(error?.name || 'unbekannt'));
    if (!blocked && fallbackToDirectAudio()) return;
    if (blocked) failPlayback('paused','Zum Starten bitte erneut auf Play tippen.');
    else scheduleReconnect('Audiowiedergabe konnte nicht gestartet werden');
  };
  try { const task=els.audio.play(); if (task?.catch) task.catch(onFailure); }
  catch (error) { onFailure(error); }
};
const togglePlayback = function togglePlayback() {
  if (!currentStation) return;
  if (playbackRequested) pausePlayback(); else resumeAudio();
};
const openStationPlayer = function openStationPlayer(station) {
  // Selecting the current station is not a play/pause action.
  selectStation(station);
};
const toggleStation = function toggleStation(station) {
  if (currentStation?.stationuuid===station.stationuuid) togglePlayback();
  else { selectStation(station); resumeAudio(); }
};
const loadHlsScript = function loadHlsScript() {
  if (window.Hls) return Promise.resolve(window.Hls);
  if (window._weltwelleHlsPromise) return window._weltwelleHlsPromise;
  window._weltwelleHlsPromise=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='https://cdn.jsdelivr.net/npm/hls.js@1.5.20/dist/hls.min.js';
    script.async=true; script.crossOrigin='anonymous';
    const timeout=setTimeout(()=>{ script.remove(); reject(new Error('HLS-Ladezeit überschritten')); },12000);
    script.onload=()=>{ clearTimeout(timeout); window.Hls ? resolve(window.Hls) : reject(new Error('HLS nicht verfügbar')); };
    script.onerror=()=>{ clearTimeout(timeout); script.remove(); reject(new Error('HLS-Bibliothek konnte nicht geladen werden')); };
    document.head.appendChild(script);
  }).catch(error=>{ window._weltwelleHlsPromise=null; throw error; });
  return window._weltwelleHlsPromise;
};
const initializeStream = async function initializeStream(station, streamUrl, generation) {
  if (generation!==streamGeneration || !playbackRequested) return;
  const isHls=station.hls===1 || /\.m3u8(?:[?#]|$)/i.test(streamUrl);
  if (!isHls || els.audio.canPlayType('application/vnd.apple.mpegurl')) {
    els.audio.src=streamUrl;
    els.audio.load();
    streamReady=true;
    if (playbackRequested) resumeAudio();
    return;
  }
  try {
    const Hls=await loadHlsScript();
    if (generation!==streamGeneration) return;
    if (!Hls.isSupported()) throw new Error('HLS wird von diesem Browser nicht unterstützt');
    const hls=new Hls({enableWorker:true,lowLatencyMode:false});
    audioHls=hls;
    hls.on(Hls.Events.MEDIA_ATTACHED,()=>{ if (generation===streamGeneration) hls.loadSource(streamUrl); });
    hls.on(Hls.Events.MANIFEST_PARSED,()=>{
      if (generation!==streamGeneration) return;
      streamReady=true;
      if (playbackRequested) resumeAudio();
    });
    hls.on(Hls.Events.ERROR, (_event,data)=>{
      if (data.fatal && generation===streamGeneration) {
        if (fallbackToDirectAudio()) return;
        streamReady=false;
        scheduleReconnect('Fataler HLS-Fehler');
      }
    });
    hls.attachMedia(els.audio);
  } catch {
    if (generation!==streamGeneration) return;
    if (fallbackToDirectAudio()) return;
    streamReady=false;
    scheduleReconnect('HLS-Wiedergabe nicht verfügbar');
  }
};
const selectStation = function selectStation(station, force=false) {
  if (!force && currentStation?.stationuuid===station.stationuuid) return;
  resetRecovery(); ++streamGeneration; ++playAttempt;
  playbackRequested=false; streamReady=false; streamStarted=false;
  pauseStopwatch();
  clearActiveAudio();
  els.audio=directAudio; applyMediaVolume(directAudio);
  spectrumBypassed=false; lastAnalysisFailureAt=null; clickCounted=false;
  currentStation=station;
  diagnose('Sender gewählt: '+String(station.name || 'Unbekannt').replace(/[\r\n]/g,' ').slice(0,100));
  syncPlayerFavorite();
  resetStopwatch();
  els.player.hidden=false;
  document.body.classList.add('has-player');
  els.playerName.textContent=station.name;
  els.playerSub.textContent=[displayCountry(station),station.codec,station.bitrate ? station.bitrate+' kbit/s' : ''].filter(Boolean).join(' · ');
  document.title=`${station.name} · Radio`;
  playerSetState('paused');
  updatePlayerArtwork();
  setMediaSession(station);
};
const closePlayer = function closePlayer() {
  resetRecovery(); ++streamGeneration; ++playAttempt; playbackRequested=false; streamReady=false; streamStarted=false;
  diagnose('Player geschlossen');
  clearActiveAudio();
  els.audio=directAudio; applyMediaVolume(directAudio);
  spectrumBypassed=false; lastAnalysisFailureAt=null; clickCounted=false;
  pauseStopwatch(); resetStopwatch();
  currentStation=null;
  syncPlayerFavorite();
  els.player.hidden=true;
  playerSetState('idle');
  document.body.classList.remove('has-player');
  document.title='Radio — Mehr nicht.';
  if ('mediaSession' in navigator) { try { navigator.mediaSession.metadata=null; } catch {} }
};

const bindPlayer = function bindPlayer() {
  setVolume(restoreVolume(),false);
  setSpectrumMode(spectrumMode,false);
  els.spectrumToggle.addEventListener('click',()=>setSpectrumMode(nextSpectrumMode()));
  els.volume.addEventListener('input',()=>setVolume(Number(els.volume.value)));
  els.magicEye.addEventListener('click',()=>{ if (!els.player.hidden) togglePlayback(); });
  syncMagicEye();
  syncSpectrum();
  els.playerToggle.addEventListener('click',togglePlayback);
  els.playerFavorite.addEventListener('click',()=>{ if (currentStation) void toggleFavorite(currentStation); });
  syncPlayerFavorite();
  for (const media of [directAudio,analysisAudio]) {
    const active=()=>media===els.audio && currentStation && playbackRequested && streamStarted && !recoveryPending;
    media.addEventListener('playing',()=>{
      if (!active() || media.paused || media.ended) return;
      // A playing event alone is not proof of progress (e.g. repeated buffer cycles).
      if (lastMediaTime===null) lastMediaTime=media.currentTime;
      else noteMediaProgress();
      markStreamPlaying();
    });
    media.addEventListener('timeupdate',()=>{ if (active()) noteMediaProgress(); });
    media.addEventListener('pause',()=>{
      if (!active() || !media.paused) return;
      // Ignore queued pause from load() during startup; watchdog covers a stalled startup.
      if (lastAudioState==='loading') return;
      scheduleReconnect('Unerwartete Pause');
    });
    media.addEventListener('waiting',()=>{
      if (!active() || media.paused) return;
      if (lastAudioState==='playing') { diagnose('Stream wartet auf Daten'); stableSince=null; }
      pauseStopwatch(); playerSetState('loading');
    });
    media.addEventListener('stalled',()=>{ if (active()) diagnose('Browser meldet Datenstau'); });
    media.addEventListener('error',()=>{
      if (!active() || !media.error) return;
      diagnose('Medienfehler '+media.error.code);
      if (fallbackToDirectAudio()) return;
      scheduleReconnect('Medienfehler – Stream neu verbinden');
    });
    media.addEventListener('ended',()=>{ if (active() && media.ended) scheduleReconnect('Stream beendet'); });
  }
};
