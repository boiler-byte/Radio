  'use strict';
  // PWA: the app shell is available offline; remote station lists and audio need internet.
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost','127.0.0.1'].includes(location.hostname))) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', {scope:'./'}).catch(error => {
        console.warn('PWA-Service-Worker konnte nicht registriert werden:', error);
      });
    });
  }
  let installPrompt = null;
  const installButton = document.getElementById('install-app');
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
    installButton.hidden = false;
  });
  installButton.addEventListener('click', async () => {
    if (!installPrompt) return;
    const prompt = installPrompt;
    installPrompt = null;
    installButton.hidden = true;
    await prompt.prompt();
    await prompt.userChoice;
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    installButton.hidden = true;
  });
  (() => {
    const API_MIRRORS = [
      'https://de1.api.radio-browser.info',
      'https://all.api.radio-browser.info'
    ];
    const PAGE_SIZE = 36;
    const DB_NAME = 'weltwelle-radio';
    const DB_VERSION = 2;
    const STORE = 'favorites';
    const DISCOVERY_STORE = 'discoveryCache';
    const DEFAULT_DISCOVERY_ID = 'de-mv-default';
    const DISCOVERY_TTL = 24 * 60 * 60 * 1000;
    const LOGO_RETRY_TTL = 7 * 24 * 60 * 60 * 1000;
    const SETTINGS_KEY = 'weltwelleRadio';
    const $ = (id) => document.getElementById(id);
    const els = {
      tabFavorites: $('tab-favorites'), menuGlyph: $('menu-glyph'),
      volumeDial: $('volume-dial'), volumeRotor: $('volume-rotor'), volumeRing: $('volume-ring-level'),
      panelFavorites: $('panel-favorites'), panelDiscover: $('panel-discover'),
      favoritesGrid: $('favorites-grid'), favoritesEmpty: $('favorites-empty'),
      favoritesCount: $('favorites-count'), favoritePresets: $('favorite-presets'), magicEye: $('magic-eye'), magicEyeLight: $('magic-eye-light'), favoriteHint: $('favorite-sort-hint'), discoverGrid: $('discover-grid'),
      resultsLabel: $('results-label'), sortLabel: $('sort-label'), loadMore: $('load-more'), refreshDiscovery: $('refresh-discovery'),
      searchForm: $('search-form'), name: $('search-name'), country: $('country'),
      filterToggle: $('filter-toggle'), filterOptions: $('filter-options'), filterSummary: $('filter-summary'), filterDone: $('filter-done'),
      region: $('region'), genre: $('genre'), language: $('language'),
      sort: $('sort'), bitrate: $('bitrate'), httpsOnly: $('https-only'),
      apiStatus: $('api-status'), apiStatusText: $('api-status-text'),
      radioInfo: $('radio-info'), radioInfoClose: $('radio-info-close'),
      labelDialog: $('preset-label-dialog'), labelForm: $('preset-label-form'), labelInput: $('preset-label-input'),
      labelStation: $('preset-label-station'), labelCancel: $('preset-label-cancel'), labelReset: $('preset-label-reset'),
      player: $('player'), playerArt: $('player-art'), playerName: $('player-name'),
      playerSub: $('player-sub'), playerStatus: $('player-status'),
      playerElapsed: $('player-elapsed'), playerToggle: $('player-toggle'), playerFavorite: $('player-favorite'),
      led: $('on-air-led'), audio: $('stream-audio'),
      spectrum: $('spectrum'), spectrumToggle: $('spectrum-toggle'), spectrumBars: [$('spectrum-low'),$('spectrum-mid'),$('spectrum-high')],
      spectrumMirrors: [$('spectrum-low-mirror'),$('spectrum-mid-mirror'),$('spectrum-high-mirror')],
      volume: $('volume'), toast: $('toast')
    };

    const ICONS = {
      play: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m8 5 12 7-12 7V5Z"/></svg>',
      pause: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5v14M16 5v14"/></svg>',
      heart: '<svg class="icon icon-sm heart-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>',
      waveform: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12h2l2-7 4 14 4-14 3 10 2-3h3"/></svg>',
      signal: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19v-8m-4 8h8M12 7v.01M8 4a6 6 0 0 0 0 9m8-9a6 6 0 0 1 0 9"/></svg>'
    };

    let db = null;
    let databaseReady = Promise.resolve();
    let activeTab = 'favorites';
    const menuModes=['favorites','discover'];
    let menuOpen=true;
    const menuLabels={favorites:'Favoriten',discover:'Entdecken',blank:'Leere Seite'};
    const menuIcons={
      favorites:'<svg class="icon" viewBox="0 0 24 24"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>',
      discover:'<svg class="icon" viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="7.3"/><path d="m16 16 5.5 5.5M7.3 10.5h6.4m-3.2-3.2v6.4"/></svg>',
      blank:'<svg class="icon" viewBox="0 0 24 24"><path d="M6 12h12"/></svg>'
    };
    let volumeValue=.75, volumeDrag=null;
    let discoverySearchPending = false;
    let favoriteMap = new Map();
    const favoriteChanges = new Set();
    let favoriteArtUrls = new Map();
    let stations = [];
    let discoveryLoaded = false;
    let discoveryKey = '', nextOffset = 0, defaultCacheSavedAt = 0;
    let discoveryFromCache = false;
    let countriesLoaded = false, countriesLoading = false;
    let isLoading = false;
    let hasMore = false;
    let searchAbort = null;
    let searchSequence = 0;
    let debounceTimer = null;
    let toastTimer = null;
    let currentStation = null;
    let audioHls = null;
    let playingSince = null;
    let elapsedMs = 0;
    let lastAudioState = 'idle';
    let playbackRequested = false;
    let streamReady = false;
    let streamStarted = false;
    let streamGeneration = 0;
    let playAttempt = 0;
    let drag = null;
    let dragCandidate = null;
    let suppressFavoriteClick = false;
    let favoritesRenderPending = false;
    let clickContext = null;
    let clickBuffer = null;
    let editingLabelId = null, labelOpener = null;
    // Use a separate CORS-enabled element for Web Audio. Never attach the
    // ordinary playback element to a MediaElementAudioSourceNode: a server
    // without CORS permission would otherwise turn its audio into silence.
    const directAudio=els.audio, analysisAudio=$('stream-audio-analysis');
    const frequencyBands=[[40,250],[250,2000],[2000,12000]];
    let spectrumContext=null, spectrumAnalyser=null, spectrumSource=null, spectrumBins=null;
    const spectrumModes=['left-right','inside-out','outside-in','off'];
    const defaultSpectrumMode='inside-out';
    const spectrumLabels={'left-right':'links nach rechts','inside-out':'innen nach außen','outside-in':'außen nach innen',off:'aus'};
    function restoreSpectrumMode() {
      const settings=readSettings();
      // Preserve explicit mode choices and the legacy off preference.
      return spectrumModes.includes(settings.spectrumMode) ? settings.spectrumMode : settings.spectrumVisible===false ? 'off' : defaultSpectrumMode;
    }
    let spectrumMode=restoreSpectrumMode();
    let spectrumFrame=null, spectrumLevels=[0,0,0], spectrumLastSignal=0;
    let spectrumBypassed=false, clickCounted=false;
    let spectrumResumeTimer=null, spectrumResumeEpoch=0, spectrumGraphFailed=false;

    // Playback intent is independent of the media element's actual state.
    const RETRY_DELAYS=[1000,3000,5000,10000,30000];
    const STALL_MS=15000, STABLE_MS=30000;
    let retryTimer=null, retryCount=0, recoveryPending=false;
    let lastAnalysisFailureAt=null;
    const ANALYSIS_FAILURE_WINDOW=15*60*1000;
    let lastProgressAt=0, lastMediaTime=null, stableSince=null;
    let compatibilityMode=readSettings().directPlayback===true;
    const DIAG_KEY='weltwelleRadioStreamDiagnosticsV24', DIAG_LIMIT=150;
    let diagnosticEntries=[];
    try {
      const stored=JSON.parse(window.localStorage.getItem(DIAG_KEY));
      if (Array.isArray(stored)) diagnosticEntries=stored.filter(x=>typeof x==='string').slice(-DIAG_LIMIT);
    } catch { /* Diagnostics must not block playback. */ }
    function renderDiagnostics() {
      $('stream-diagnostics-log').value=diagnosticEntries.join('\n');
      $('stream-diagnostics-mode').textContent=compatibilityMode ? 'Direkt (manuell)' :
        spectrumBypassed || spectrumGraphFailed ? 'Direkt (automatischer Fallback)' :
        els.audio===analysisAudio ? 'Web Audio / EQ' : 'Automatisch (direkt)';
      $('stream-restart').disabled=!currentStation;
      $('stream-direct-mode').checked=compatibilityMode;
    }
    function diagnose(message) {
      // No URLs, tokens, IP addresses or external uploads. Keep a bounded local log.
      diagnosticEntries.push(new Date().toISOString().replace('T',' ').slice(0,19)+' UTC · '+message);
      if (diagnosticEntries.length>DIAG_LIMIT) diagnosticEntries.splice(0,diagnosticEntries.length-DIAG_LIMIT);
      try { window.localStorage.setItem(DIAG_KEY,JSON.stringify(diagnosticEntries)); } catch {}
      if (els.radioInfo.hasAttribute('open')) renderDiagnostics();
    }
    function clearRetryTimer() {
      if (retryTimer!==null) clearTimeout(retryTimer);
      retryTimer=null;
    }
    function resetRecovery() {
      clearRetryTimer(); retryCount=0; recoveryPending=false;
      lastProgressAt=0; lastMediaTime=null; stableSince=null;
    }
    function armProgressWatch() {
      lastProgressAt=Date.now(); lastMediaTime=null; stableSince=null;
    }
    function teardownStream() {
      // Invalidate pending play promises, HLS callbacks and graph-resume checks
      // before releasing the old transport. Do not clear the station or elapsed time.
      ++streamGeneration; ++playAttempt;
      streamReady=false; streamStarted=false;
      pauseStopwatch(); clearActiveAudio();
      els.audio=directAudio; applyMediaVolume(directAudio);
      lastProgressAt=0; lastMediaTime=null; stableSince=null;
    }
    function scheduleReconnect(reason, immediate=false) {
      if (!currentStation || !playbackRequested) return;
      if (recoveryPending && !immediate) return;
      clearRetryTimer();
      const wasAnalysis=els.audio===analysisAudio;
      recoveryPending=true;
      diagnose(reason);
      // If the same station repeatedly fails, remove the optional graph from
      // the recovery path. CORS/graph errors also have an immediate fallback.
      if (wasAnalysis && !spectrumBypassed && navigator.onLine!==false) {
        const now=Date.now();
        if (lastAnalysisFailureAt!==null && now-lastAnalysisFailureAt<=ANALYSIS_FAILURE_WINDOW) {
          spectrumBypassed=true;
          diagnose('Kompatibilitätsmodus automatisch aktiviert (wiederholte Abbrüche)');
        }
        lastAnalysisFailureAt=now;
      }
      teardownStream(); playerSetState('reconnecting');
      if (navigator.onLine===false) {
        diagnose('Offline – Wiederverbindung wartet auf Netzwerk');
        return;
      }
      const generation=streamGeneration;
      const delay=immediate ? 0 : RETRY_DELAYS[Math.min(retryCount,RETRY_DELAYS.length-1)];
      retryTimer=setTimeout(()=>{
        retryTimer=null;
        if (generation!==streamGeneration || !playbackRequested || !currentStation) return;
        if (navigator.onLine===false) return;
        recoveryPending=false; ++retryCount;
        diagnose('Reconnect #'+retryCount);
        resumeAudio();
      },delay);
    }
    function restartCurrentStream() {
      if (!currentStation) return;
      resetRecovery(); teardownStream();
      diagnose('Manueller Neustart');
      // Call play in the original click gesture, important for mobile autoplay.
      resumeAudio();
    }
    function noteMediaProgress() {
      if (!playbackRequested || !streamStarted || recoveryPending || els.audio.paused || els.audio.ended) return;
      const now=Date.now(), time=els.audio.currentTime;
      if (!Number.isFinite(time)) return;
      if (lastMediaTime===null) { lastMediaTime=time; return; }
      if (Math.abs(time-lastMediaTime)<.05) return;
      lastMediaTime=time;
      if (now-lastProgressAt>STALL_MS) stableSince=null;
      lastProgressAt=now;
      if (lastAudioState!=='playing' && els.audio.readyState>=2) markStreamPlaying();
      if (stableSince===null) stableSince=now;
      if (retryCount && now-stableSince>=STABLE_MS) {
        retryCount=0; diagnose('Stream wieder stabil');
      }
    }
    function markStreamPlaying() {
      if (lastAudioState!=='playing') diagnose('Wiedergabe läuft ('+(els.audio===analysisAudio?'Web Audio':'direkt')+')');
      if (playingSince===null) playingSince=Date.now();
      document.title=`${currentStation.name} · Radio`;
      playerSetState('playing');
    }
    function checkStreamHealth(reason) {
      if (!currentStation || !playbackRequested) return;
      if (navigator.onLine===false) { scheduleReconnect('Netzwerk offline'); return; }
      if (recoveryPending) {
        if (retryTimer===null) scheduleReconnect(reason+' – Netzwerk wieder verfügbar',true);
        return;
      }
      if (els.audio===analysisAudio && spectrumContext && spectrumContext.state!=='running') {
        resumeSpectrumContext();
        // If resume fails or hangs, the existing graph timeout switches to direct audio.
      }
      noteMediaProgress();
      if (els.audio.error || els.audio.ended) { scheduleReconnect(reason+' – Medienfehler/Streamende'); return; }
      if (lastProgressAt && Date.now()-lastProgressAt>=STALL_MS) {
        scheduleReconnect(reason+' – 15 s ohne Medienfortschritt');
      }
    }

    function setSpectrumLevels(levels) {
      levels.forEach((value,i)=>{
        const transform=`scaleX(${value.toFixed(3)})`;
        els.spectrumBars[i].style.transform=transform;
        els.spectrumMirrors[i].style.transform=transform;
      });
    }
    function setSpectrumStatus(state) {
      // Keep the internal analyser state; no separate status text in the UI.
      els.spectrum.dataset.state=state;
    }
    function restingSpectrumStatus() {
      if (lastAudioState==='playing') {
        if (!spectrumAllowed()) return 'reduced';
        if (document.hidden) return 'hidden';
        if (els.audio!==analysisAudio || spectrumGraphFailed) return 'unavailable';
        return 'waiting';
      }
      return ['idle','paused','loading','reconnecting','error'].includes(lastAudioState) ? lastAudioState : 'idle';
    }
    function stopSpectrum() {
      if (spectrumFrame!==null) cancelAnimationFrame(spectrumFrame);
      spectrumFrame=null; spectrumLevels=[0,0,0]; spectrumLastSignal=0;
      setSpectrumLevels(spectrumLevels);
      els.spectrum.classList.remove('is-active');
      setSpectrumStatus(restingSpectrumStatus());
    }
    function spectrumAllowed() {
      return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    }
    function spectrumRunning() {
      return spectrumMode!=='off' && !spectrumGraphFailed && els.audio===analysisAudio && spectrumContext?.state==='running' && spectrumAnalyser &&
        lastAudioState==='playing' && playbackRequested && !analysisAudio.paused && !document.hidden && spectrumAllowed();
    }
    function drawSpectrum() {
      spectrumFrame=null;
      if (!spectrumRunning()) { stopSpectrum(); return; }
      try { spectrumAnalyser.getFloatFrequencyData(spectrumBins); }
      catch { spectrumGraphFailed=true; if (!fallbackToDirectAudio()) stopSpectrum(); return; }
      const hzPerBin=spectrumContext.sampleRate/spectrumAnalyser.fftSize;
      let hasSignal=false;
      frequencyBands.forEach(([low,high],i)=>{
        const start=Math.max(1,Math.ceil(low/hzPerBin));
        const end=Math.min(spectrumBins.length,Math.ceil(high/hzPerBin));
        // Peak spectral magnitude in each band, not three copies of volume.
        let peak=-Infinity;
        for (let bin=start;bin<end;bin++) peak=Math.max(peak,spectrumBins[bin]);
        if (Number.isFinite(peak) && peak>-85) hasSignal=true;
        // A slightly wider dB range keeps quieter voices and treble visible.
        const level=Number.isFinite(peak) ? Math.max(0,Math.min(1,(peak+85)/73)) : 0;
        const previous=spectrumLevels[i];
        spectrumLevels[i]=previous+(level-previous)*(level>previous?.65:.22);
      });
      setSpectrumLevels(spectrumLevels);
      const now=Date.now();
      if (hasSignal) { spectrumLastSignal=now; setSpectrumStatus('live'); }
      else if (now-spectrumLastSignal>1500) setSpectrumStatus('silent');
      spectrumFrame=requestAnimationFrame(drawSpectrum);
    }
    function syncSpectrum() {
      if (!spectrumRunning()) { stopSpectrum(); return; }
      if (spectrumFrame!==null) return;
      els.spectrum.classList.add('is-active');
      spectrumLastSignal=Date.now();
      setSpectrumStatus('waiting');
      spectrumFrame=requestAnimationFrame(drawSpectrum);
    }
    // Display preference only: keep the current audio element and Web Audio
    // graph connected, so toggling never restarts or mutes a running stream.
    function nextSpectrumMode() {
      return spectrumModes[(spectrumModes.indexOf(spectrumMode)+1)%spectrumModes.length];
    }
    function setSpectrumMode(mode, persist=true) {
      spectrumMode=spectrumModes.includes(mode)?mode:defaultSpectrumMode;
      els.spectrum.dataset.mode=spectrumMode;
      els.spectrum.hidden=spectrumMode==='off';
      const current=spectrumLabels[spectrumMode], next=spectrumLabels[nextSpectrumMode()];
      els.spectrumToggle.setAttribute('aria-label',`EQ-Anzeige: ${current}. Nächster Modus: ${next}.`);
      els.spectrumToggle.title=`EQ: ${current} → ${next}`;
      syncSpectrum();
      if (persist) saveSettings({spectrumMode,spectrumVisible:spectrumMode!=='off'});
    }
    function clearSpectrumResumeTimer() {
      if (spectrumResumeTimer!==null) clearTimeout(spectrumResumeTimer);
      spectrumResumeTimer=null; ++spectrumResumeEpoch;
    }
    function resumeSpectrumContext() {
      if (els.audio!==analysisAudio || !spectrumContext || spectrumContext.state==='running' || spectrumResumeTimer!==null) return;
      const generation=streamGeneration, epoch=++spectrumResumeEpoch;
      const check=()=>{
        if (epoch!==spectrumResumeEpoch || generation!==streamGeneration || els.audio!==analysisAudio) return;
        clearSpectrumResumeTimer();
        if (!playbackRequested) return;
        if (spectrumContext.state==='running') syncSpectrum();
        else fallbackToDirectAudio();
      };
      // Some mobile browsers leave resume() pending instead of rejecting.
      spectrumResumeTimer=setTimeout(check,1800);
      try { Promise.resolve(spectrumContext.resume()).then(check,check); }
      catch { check(); }
    }
    function prepareSpectrum() {
      if (compatibilityMode || spectrumBypassed || spectrumGraphFailed || !spectrumAllowed()) return;
      const AudioContext=window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      try {
        if (!spectrumContext) {
          spectrumContext=new AudioContext();
          spectrumAnalyser=spectrumContext.createAnalyser();
          spectrumAnalyser.fftSize=4096;
          spectrumAnalyser.smoothingTimeConstant=.55;
          spectrumBins=new Float32Array(spectrumAnalyser.frequencyBinCount);
          spectrumAnalyser.connect(spectrumContext.destination);
          spectrumSource=spectrumContext.createMediaElementSource(analysisAudio);
          spectrumSource.connect(spectrumAnalyser);
          spectrumContext.addEventListener('statechange',()=>{
            syncSpectrum();
            // A closed graph cannot resume. Suspended/interrupted graphs may
            // recover automatically when the device returns to the foreground.
            if (els.audio!==analysisAudio || !playbackRequested) return;
            if (spectrumContext.state==='closed') fallbackToDirectAudio();
            else if (spectrumContext.state!=='running') { diagnose('AudioContext: '+spectrumContext.state); resumeSpectrumContext(); }
          });
        }
        if (!spectrumSource || spectrumContext.state==='closed') return;
        els.audio=analysisAudio;
        applyMediaVolume(els.audio);
      } catch {
        // No analyser support: direct media playback stays untouched.
        spectrumBypassed=true; spectrumGraphFailed=true;
        els.audio=directAudio;
      }
    }
    function clearActiveAudio() {
      clearSpectrumResumeTimer();
      closeHls();
      els.audio.pause();
      els.audio.removeAttribute('src');
      els.audio.load();
      stopSpectrum();
    }
    function fallbackToDirectAudio() {
      if (els.audio!==analysisAudio || !currentStation || spectrumBypassed || !playbackRequested) return false;
      const requested=playbackRequested, station=currentStation, url=safeStreamUrl(station);
      spectrumBypassed=true;
      diagnose('Kompatibilitätsmodus automatisch aktiviert (AudioContext/CORS/Medienfehler)');
      clearRetryTimer(); recoveryPending=false;
      ++streamGeneration; ++playAttempt;
      playbackRequested=false; streamReady=false; streamStarted=false;
      // Switch the active reference before stopping the old element so queued
      // media events and rejected play promises cannot affect the fallback.
      clearSpectrumResumeTimer(); closeHls();
      els.audio=directAudio; applyMediaVolume(directAudio);
      analysisAudio.pause(); analysisAudio.removeAttribute('src'); analysisAudio.load();
      pauseStopwatch(); stopSpectrum();
      playbackRequested=requested;
      playerSetState(requested?'loading':'paused');
      if (requested && navigator.onLine===false) {
        scheduleReconnect('Netzwerk offline beim Audio-Fallback');
      } else if (requested && url) {
        streamStarted=true; armProgressWatch();
        void initializeStream(station,url,streamGeneration);
      } else if (requested) {
        failPlayback('error','Für diesen Sender ist keine gültige Stream-URL hinterlegt.');
      }
      return true;
    }
    document.addEventListener('visibilitychange',()=>{
      syncSpectrum();
      diagnose(document.hidden?'App im Hintergrund':'App wieder sichtbar');
      if (!document.hidden) checkStreamHealth('Rückkehr zur App');
    });
    window.matchMedia?.('(prefers-reduced-motion: reduce)').addEventListener?.('change',syncSpectrum);


    // A short, distinct mechanical snap: spring attack, switch contact, housing resonance.
    function mechanicalClick() {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;
        if (!clickContext || clickContext.state==='closed') {
          clickContext = new AudioContext();
          const rate=clickContext.sampleRate;
          clickBuffer=clickContext.createBuffer(1,Math.ceil(rate*.095),rate);
          const samples=clickBuffer.getChannelData(0);
          let seed=38127, previous=0;
          for (let i=0;i<samples.length;i++) {
            seed=(Math.imul(seed,1664525)+1013904223)>>>0;
            const noise=seed/2147483648-1;
            const t=i/rate, contact=t-.012, release=t-.032;
            const attack=Math.min(1,t*2800);
            const snap=.33*(noise-previous*.68)*Math.exp(-t*205);
            const thump=.20*Math.sin(2*Math.PI*180*t)*Math.exp(-t*82);
            const latch=contact>=0 ? .19*(noise-previous*.55)*Math.exp(-contact*310)*Math.min(1,contact*3000) : 0;
            const body=.10*Math.sin(2*Math.PI*520*t)*Math.exp(-t*155);
            const tick=release>=0 ? .07*(noise-previous*.8)*Math.exp(-release*250)*Math.min(1,release*3000) : 0;
            const tail=Math.min(1,(samples.length-i-1)/(rate*.004));
            samples[i]=Math.max(-.75,Math.min(.75,(attack*(snap+thump+body)+latch+tick)*tail));
            previous=noise;
          }
        }
        const play=()=>{
          if (clickContext.state!=='running') return;
          const source=clickContext.createBufferSource();
          source.buffer=clickBuffer; source.connect(clickContext.destination);
          source.onended=()=>source.disconnect(); source.start();
        };
        if (clickContext.state==='running') play();
        else void clickContext.resume().then(play).catch(()=>{});
      } catch { /* A blocked sound must never block the radio. */ }
    }
    function pressPreset(button) {
      button.classList.remove('key-strike');
      void button.offsetWidth;
      button.classList.add('key-strike');
      mechanicalClick();
    }

    function setApiStatus(mode, label) {
      els.apiStatus.dataset.status = mode;
      els.apiStatusText.textContent = label;
    }
    // The info dialog is available in every API status, including offline.
    els.apiStatus.addEventListener('click',()=>{
      if (!els.radioInfo.hasAttribute('open')) { renderDiagnostics(); openInfoDialog(); }
    });
    function openInfoDialog() {
      if (typeof els.radioInfo.showModal==='function') els.radioInfo.showModal();
      else { els.radioInfo.setAttribute('open',''); els.radioInfo.classList.add('legacy-dialog'); }
    }
    function closeInfoDialog() {
      if (typeof els.radioInfo.close==='function') els.radioInfo.close();
      else { els.radioInfo.removeAttribute('open'); els.radioInfo.classList.remove('legacy-dialog'); els.apiStatus.focus(); }
    }
    els.radioInfoClose.addEventListener('click',closeInfoDialog);
    els.radioInfo.addEventListener('click',event=>{
      if (event.target!==els.radioInfo) return;
      const rect=els.radioInfo.getBoundingClientRect();
      if (event.clientX<rect.left || event.clientX>rect.right || event.clientY<rect.top || event.clientY>rect.bottom) closeInfoDialog();
    });
    els.radioInfo.addEventListener('close',()=>els.apiStatus.focus({preventScroll:true}));

    function showToast(message, isError = false) {
      clearTimeout(toastTimer);
      els.toast.textContent = message;
      els.toast.classList.toggle('is-error', isError);
      els.toast.classList.add('show');
      toastTimer = setTimeout(() => els.toast.classList.remove('show'), 4400);
    }
    function formatElapsed(milliseconds) {
      const total = Math.max(0, Math.floor(milliseconds / 1000));
      const seconds = String(total % 60).padStart(2, '0');
      const mins = Math.floor(total / 60);
      if (mins >= 60) return `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2,'0')}:${seconds}`;
      return `${String(mins).padStart(2,'0')}:${seconds}`;
    }
    function updateElapsed() {
      const duration = elapsedMs + (playingSince === null ? 0 : Date.now() - playingSince);
      els.playerElapsed.textContent = formatElapsed(duration);
    }
    setInterval(updateElapsed, 1000);
    updateElapsed();

    function normalizeStation(raw) {
      const name = String(raw?.name || 'Unbekannter Sender').trim() || 'Unbekannter Sender';
      return {
        stationuuid: String(raw?.stationuuid || ''), name,
        url: String(raw?.url || ''), url_resolved: String(raw?.url_resolved || ''),
        favicon: String(raw?.favicon || ''), country: String(raw?.country || ''),
        countrycode: String(raw?.countrycode || ''), state: String(raw?.state || ''),
        language: String(raw?.language || ''), tags: String(raw?.tags || ''),
        codec: String(raw?.codec || ''), bitrate: Number(raw?.bitrate) || 0,
        hls: Number(raw?.hls) || 0, clickcount: Number(raw?.clickcount) || 0,
        votes: Number(raw?.votes) || 0, iso_3166_2: String(raw?.iso_3166_2 || '')
      };
    }
    const displayNames = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['de'], {type:'region'}) : null;
    function displayCountry(station) {
      const code = String(station.countrycode || '').toUpperCase();
      if (/^[A-Z]{2}$/.test(code) && displayNames) return displayNames.of(code);
      return station.country?.trim() || code || 'Weltweit';
    }
    function displayPlace(station) {
      const region = station.state?.trim();
      const country = displayCountry(station);
      return region ? `${region} · ${country}` : country;
    }
    function shortTag(station) {
      return station.tags?.split(',').map(x => x.trim()).find(x => x.length > 1)?.slice(0, 23) || 'Live-Radio';
    }
    function initials(station) {
      const words = station.name.replace(/[^\p{L}\p{N} ]/gu,' ').split(/\s+/).filter(Boolean);
      return ((words.length > 1 ? words[0][0] + words[1][0] : (words[0] || 'FM').slice(0,2)) || 'FM').toUpperCase();
    }
    const PRESET_LABEL_MAX=8;
    function cleanPresetLabel(value) {
      const clean=String(value ?? '').normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu,' ').replace(/\s+/gu,' ').trim().toLocaleUpperCase('de-DE');
      return [...clean].slice(0,PRESET_LABEL_MAX).join('').trim();
    }
    function automaticPresetLabel(station) {
      const name=String(station.name || '').normalize('NFC').trim();
      const rules=[
        [/\bNDR\s*1\b/i,'NDR 1'], [/\bNDR\s*2\b/i,'NDR 2'], [/\bNDR\s*INFO\b/i,'NDR INFO'],
        [/\bNDR\s*KULTUR\b/i,'NDR K'], [/\bN[\s-]*JOY\b/i,'N-JOY'], [/ostseewelle/i,'OSTSEE'],
        [/antenne.*(?:mecklenburg|\bmv\b)/i,'ANT MV'], [/deutschlandfunk\s*kultur/i,'DLF K'],
        [/deutschlandfunk\s*nova/i,'DLF NOVA'], [/deutschlandfunk/i,'DLF'],
        [/radio\s*paloma/i,'PALOMA'], [/klassik\s*radio/i,'KLASSIK'], [/80s80s/i,'80S80S']
      ];
      for (const [pattern,label] of rules) if (pattern.test(name)) return label;
      const words=name.replace(/[^\p{L}\p{N}&+.-]+/gu,' ').split(/\s+/).filter(Boolean);
      const useful=words.filter(word=>!/^(radio|webradio|internetradio|live|stream|hit-radio)$/i.test(word));
      const list=useful.length ? useful : words;
      const full=list.join(' ');
      if ([...full.toLocaleUpperCase('de-DE')].length<=PRESET_LABEL_MAX && full) return cleanPresetLabel(full);
      const first=list[0] || 'RADIO';
      const second=list[1] || '';
      if (/^\d+[A-Za-z]?$/u.test(second) && [...(first+' '+second)].length<=PRESET_LABEL_MAX) return cleanPresetLabel(first+' '+second);
      if (list.length>1 && [...first].length<=3) {
        return cleanPresetLabel(first+' '+second);
      }
      return cleanPresetLabel(first);
    }
    function presetLabel(station) {
      return cleanPresetLabel(station.shortLabel) || automaticPresetLabel(station);
    }
    function openLabelEditor(id,opener) {
      const station=favoriteMap.get(id);
      if (!station || els.labelDialog.open) return;
      editingLabelId=id; labelOpener=opener;
      els.labelStation.textContent=station.name;
      els.labelInput.value=presetLabel(station);
      els.labelInput.placeholder=automaticPresetLabel(station);
      els.labelDialog.showModal();
      els.labelInput.focus(); els.labelInput.select?.();
    }
    async function savePresetLabel(id,value) {
      const station=favoriteMap.get(id);
      if (!station) return false;
      const updated={...station,shortLabel:cleanPresetLabel(value) || automaticPresetLabel(station)};
      favoriteMap.set(id,updated);
      renderFavoritePresets(orderedFavorites());
      // Do not replace the favorite card or its focused control.
      const button=[...els.favoritesGrid.children].find(card=>card.dataset.stationId===id)?.querySelector('.preset-label-edit');
      if (button) updateLabelEditButton(button,updated);
      try {
        if (!db) throw new Error('IndexedDB nicht verfügbar');
        await saveFavorite(updated);
        showToast('Kurzlabel gespeichert');
      } catch { showToast('Kurzlabel nur für diese Sitzung geändert.',true); }
      return true;
    }
    function updateLabelEditButton(button,station) {
      button.textContent=`${presetLabel(station)} · ✎`;
      button.title='Tastenbeschriftung ändern';
      button.setAttribute('aria-label',`Kurzlabel für ${station.name} ändern: ${presetLabel(station)}`);
    }
    els.labelForm.addEventListener('submit',event=>{
      event.preventDefault();
      if (editingLabelId!==null) void savePresetLabel(editingLabelId,els.labelInput.value);
      els.labelDialog.close();
    });
    els.labelReset.addEventListener('click',()=>{
      const station=favoriteMap.get(editingLabelId);
      if (station) els.labelInput.value=automaticPresetLabel(station);
      els.labelInput.focus();
    });
    els.labelCancel.addEventListener('click',()=>els.labelDialog.close());
    els.labelDialog.addEventListener('close',()=>{
      const id=editingLabelId;
      editingLabelId=null;
      const target=labelOpener?.isConnected ? labelOpener : [...els.favoritesGrid.children].find(card=>card.dataset.stationId===id)?.querySelector('.preset-label-edit');
      labelOpener=null; target?.focus({preventScroll:true});
    });
    function safeUrl(value) {
      try { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) ? url.href : ''; }
      catch { return ''; }
    }

    async function apiGet(path, params = {}, externalSignal = null) {
      const query = new URLSearchParams(params).toString();
      let lastError = null;
      for (const origin of API_MIRRORS) {
        if (externalSignal?.aborted) throw new DOMException('Abgebrochen', 'AbortError');
        const controller = new AbortController();
        const onAbort = () => controller.abort();
        externalSignal?.addEventListener('abort', onAbort, {once:true});
        const timeout = setTimeout(() => controller.abort(), 11500);
        try {
          const response = await fetch(`${origin}/json/${path}${query ? '?' + query : ''}`, {
            method:'GET', signal:controller.signal, mode:'cors', cache:'no-store',
            headers:{'Accept':'application/json'}
          });
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const data = await response.json();
          setApiStatus('online', 'Signal verbunden');
          return data;
        } catch (error) {
          if (externalSignal?.aborted) throw error;
          lastError = error;
        } finally {
          clearTimeout(timeout);
          externalSignal?.removeEventListener('abort', onAbort);
        }
      }
      setApiStatus('offline','API nicht erreichbar');
      throw lastError || new Error('Radio Browser ist nicht erreichbar.');
    }

    // IndexedDB stores station metadata AND a small image Blob. No base64 image strings.
    function openDatabase() {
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
    }
    function idbRequest(type, operation, storeName=STORE) {
      if (!db) return Promise.resolve(null);
      return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, type);
        const request = operation(tx.objectStore(storeName));
        tx.oncomplete = () => resolve(request.result);
        request.onerror = () => reject(request.error || new Error('Datenbankfehler'));
        tx.onabort = () => reject(tx.error || new Error('Transaktion abgebrochen'));
      });
    }
    function saveFavorite(record) { return idbRequest('readwrite', store => store.put(record)); }
    function deleteFavorite(id) { return idbRequest('readwrite', store => store.delete(id)); }
    function allFavorites() { return idbRequest('readonly', store => store.getAll()); }
    function readDiscoveryCache() {
      return idbRequest('readonly',store=>store.get(DEFAULT_DISCOVERY_ID),DISCOVERY_STORE).catch(()=>null);
    }
    function saveDiscoveryCache(record) {
      return idbRequest('readwrite',store=>store.put(record),DISCOVERY_STORE).catch(()=>null);
    }
    function orderedFavorites() {
      return [...favoriteMap.values()].sort((a,b)=>{
        const ap=Number.isSafeInteger(a.position) && a.position>=0 ? a.position : Infinity;
        const bp=Number.isSafeInteger(b.position) && b.position>=0 ? b.position : Infinity;
        if (ap!==bp) return ap<bp ? -1 : 1;
        const time=(Number(b.savedAt)||0)-(Number(a.savedAt)||0);
        return time || (a.stationuuid<b.stationuuid ? -1 : a.stationuuid>b.stationuuid ? 1 : 0);
      });
    }
    function persistFavoritePositions(records) {
      if (!db || !records.length) return Promise.resolve();
      return new Promise((resolve,reject)=>{
        const tx=db.transaction(STORE,'readwrite'), store=tx.objectStore(STORE);
        tx.oncomplete=resolve;
        tx.onabort=()=>reject(tx.error || new Error('Sortierung nicht gespeichert'));
        tx.onerror=()=>reject(tx.error || new Error('Sortierung nicht gespeichert'));
        for (const record of records) store.put(record);
      });
    }
    function assignFavoritePositions(items) {
      const changed=[];
      items.forEach((record,position)=>{
        if (record.position===position) return;
        const updated={...record,position};
        favoriteMap.set(record.stationuuid,updated); changed.push(updated);
      });
      return changed;
    }
    function moveFavoriteTo(id, targetIndex, focus=false) {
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
    }
    function updateArtworkUrl(id, blob) {
      const old = favoriteArtUrls.get(id);
      if (old) URL.revokeObjectURL(old);
      if (blob instanceof Blob && blob.size) favoriteArtUrls.set(id, URL.createObjectURL(blob));
      else favoriteArtUrls.delete(id);
    }

    function canvasToBlob(canvas) {
      return new Promise(resolve => {
        canvas.toBlob(blob => {
          if (blob) return resolve(blob);
          canvas.toBlob(fallback => resolve(fallback), 'image/png');
        }, 'image/webp', .74);
      });
    }
    async function makeFallbackArtwork(station) {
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
    }
    async function loadAndCompressLogo(sourceUrl) {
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
    }
    async function improveFavoriteLogo(record) {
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
    }
    async function upgradeExistingLogos(items) {
      // Limit concurrent requests while migrating older saved favorites.
      const queue=items.filter(item=>item.artworkKind!=='logo' && safeUrl(item.favicon));
      const worker=async()=>{ while (queue.length) await improveFavoriteLogo(queue.shift()); };
      await Promise.all([worker(),worker()]);
    }
    async function toggleFavorite(station) {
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
    }

    function artworkSources(station,useCached=true) {
      const saved=useCached ? favoriteMap.get(station.stationuuid) : null;
      const cached=useCached ? favoriteArtUrls.get(station.stationuuid) : null;
      const remote=safeUrl(saved?.favicon || station.favicon);
      // Never replace a visible original logo with a temporary generated image.
      // Legacy blobs may be original artwork or fallback artwork; prefer their
      // original URL online until their format can be migrated.
      const candidates=saved?.artworkKind==='logo' || navigator.onLine===false
        ? [cached,remote] : [remote,cached];
      return [...new Set(candidates.filter(Boolean))];
    }
    function appendStationImage(container,sources,className='',lazy=true) {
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
    }
    function makeArtwork(station, useCached = true) {
      const art=document.createElement('div');
      art.className='art';
      const letters=document.createElement('span');
      letters.className='art-letters'; letters.textContent=initials(station);
      art.appendChild(letters);
      appendStationImage(art,artworkSources(station,useCached));
      return art;
    }
    function makeStationCard(station, isFavoriteCard=false) {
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
    }
    function setFavoriteButton(button,name,saved) {
      button.setAttribute('aria-pressed',String(saved));
      button.setAttribute('aria-label',saved ? `${name} aus Favoriten entfernen` : `${name} zu Favoriten hinzufügen`);
      button.title=saved ? 'Favorit entfernen' : 'Favorit speichern';
    }
    function syncPlayerFavorite() {
      const station=currentStation;
      const id=station?.stationuuid;
      setFavoriteButton(els.playerFavorite,station?.name || 'Sender',Boolean(id && favoriteMap.has(id)));
      els.playerFavorite.disabled=!id || favoriteChanges.has(id);
    }
    function syncDiscoveryFavorites() {
      for (const card of els.discoverGrid.children) {
        const marker=card.querySelector('.favorite-marker');
        const button=card.querySelector('.favorite-btn');
        if (!marker || !button) continue;
        const saved=favoriteMap.has(card.dataset.stationId);
        card.classList.toggle('is-favorite',saved);
        marker.hidden=!saved;
        setFavoriteButton(button,card.querySelector('.station-name').textContent,saved);
      }
    }
    function setCardPlayback(card,button,station) {
      const selected=currentStation?.stationuuid===station.stationuuid;
      const active=selected && playbackRequested;
      card.classList.toggle('is-current',selected);
      const label=active ? (lastAudioState==='playing' ? 'On Air' : 'Verbinden') : 'Hören';
      button.innerHTML=(active ? ICONS.pause : ICONS.play)+`<span>${label}</span>`;
      button.setAttribute('aria-label',`${station.name} ${active ? 'pausieren' : 'abspielen'}`);
    }
    function syncPlaybackControls() {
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
    }
    function renderFavoritePresets(items) {
      const strip=els.favoritePresets;
      items=items.slice(0,5);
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
    }
    function renderFavorites() {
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
    }

    // Each drop targets a fixed grid slot, in reading order. Preview and commit use the same index.
    // Mouse/pen: drag any non-interactive part of the tile. Touch: hold the tile briefly, then drag.
    const grid=els.favoritesGrid;
    const cardAt=target=>target.closest?.('.sortable-favorite');
    function dragStartCandidate(card,x,y,kind,id) {
      if (drag || dragCandidate || grid.children.length<2) return false;
      dragCandidate={card,x,y,kind,id,timer:null};
      return true;
    }
    function beginDrag(x,y) {
      const candidate=dragCandidate;
      if (!candidate || !candidate.card.isConnected) { cancelCandidate(); return; }
      clearTimeout(candidate.timer); dragCandidate=null;
      suppressFavoriteClick=true;
      grid.classList.add('is-sorting');
      const cards=[...grid.children];
      const from=cards.indexOf(candidate.card);
      if (from<0) { grid.classList.remove('is-sorting'); return; }
      const rect=candidate.card.getBoundingClientRect();
      const slots=cards.map(card=>{
        const r=card.getBoundingClientRect();
        return {x:r.left+window.scrollX+r.width/2,y:r.top+window.scrollY+r.height/2};
      });
      const ghost=candidate.card.cloneNode(true);
      ghost.classList.add('favorite-drag-ghost'); ghost.setAttribute('aria-hidden','true'); ghost.removeAttribute('tabindex'); ghost.inert=true;
      ghost.style.width=`${rect.width}px`; ghost.style.height=`${rect.height}px`;
      document.body.appendChild(ghost);
      candidate.card.classList.add('drag-placeholder');
      drag={...candidate,cards,slots,from,to:from,ghost,dx:candidate.x-rect.left,dy:candidate.y-rect.top,px:x,py:y,frame:0};
      updateDrag(x,y);
      drag.frame=requestAnimationFrame(dragScroll);
    }
    function nearestSlot(slots,x,y) {
      // Choose a row first, then the nearest column in that row. Stable tie-break: earlier slot.
      let row=slots[0];
      for (const slot of slots) if (Math.abs(slot.y-y)<Math.abs(row.y-y)) row=slot;
      let best=slots.indexOf(row), distance=Infinity;
      slots.forEach((slot,i)=>{
        if (Math.abs(slot.y-row.y)>1) return;
        const d=Math.abs(slot.x-x);
        if (d<distance) { best=i; distance=d; }
      });
      return best;
    }
    function updateDrag(x,y) {
      if (!drag) return;
      drag.px=x; drag.py=y;
      drag.ghost.style.transform=`translate3d(${x-drag.dx}px,${y-drag.dy}px,0)`;
      const index=nearestSlot(drag.slots,x+window.scrollX,y+window.scrollY);
      if (index===drag.to) return;
      drag.to=index;
      const others=[...grid.children].filter(card=>card!==drag.card);
      grid.insertBefore(drag.card,others[index] || null);
    }
    function dragScroll() {
      if (!drag) return;
      const edge=65, playerTop=els.player.hidden ? window.innerHeight : els.player.getBoundingClientRect().top;
      const speed=drag.py<edge ? -Math.ceil((edge-drag.py)/5) : drag.py>playerTop-edge ? Math.ceil((drag.py-playerTop+edge)/5) : 0;
      if (speed) window.scrollBy({top:Math.max(-24,Math.min(24,speed)),behavior:'instant'});
      updateDrag(drag.px,drag.py);
      drag.frame=requestAnimationFrame(dragScroll);
    }
    function cancelCandidate() {
      if (!dragCandidate) return;
      clearTimeout(dragCandidate.timer); dragCandidate=null;
      if (!drag && favoritesRenderPending) renderFavorites();
    }
    function finishDrag(commit) {
      cancelCandidate();
      if (!drag) return;
      const {card,ghost,frame,to,px,py}=drag;
      cancelAnimationFrame(frame); ghost.remove();
      card.classList.remove('drag-placeholder'); grid.classList.remove('is-sorting');
      const bounds=grid.getBoundingClientRect();
      commit=commit && px>=bounds.left-18 && px<=bounds.right+18 && py>=bounds.top-18 && py<=bounds.bottom+18;
      drag=null;
      if (!commit || !moveFavoriteTo(card.dataset.stationId,to)) renderFavorites();
    }
    // A drag must never activate the tile through the subsequent synthesized click.
    grid.addEventListener('click',event=>{
      if (!suppressFavoriteClick || event.detail===0) return;
      suppressFavoriteClick=false;
      event.preventDefault(); event.stopPropagation();
    },true);
    grid.addEventListener('pointerdown',event=>{
      if (event.isPrimary && !drag && !dragCandidate) suppressFavoriteClick=false;
      if (event.pointerType==='touch' || event.button!==0 || !event.isPrimary || event.target.closest('button,a,input')) return;
      const card=cardAt(event.target);
      if (card) dragStartCandidate(card,event.clientX,event.clientY,'pointer',event.pointerId);
    });
    window.addEventListener('pointermove',event=>{
      if (drag?.kind==='pointer' && drag.id===event.pointerId) { event.preventDefault(); updateDrag(event.clientX,event.clientY); return; }
      if (dragCandidate?.kind!=='pointer' || dragCandidate.id!==event.pointerId) return;
      if (Math.hypot(event.clientX-dragCandidate.x,event.clientY-dragCandidate.y)>=6) {
        event.preventDefault(); beginDrag(event.clientX,event.clientY);
      }
    },{passive:false});
    window.addEventListener('pointerup',event=>{
      if (drag?.kind==='pointer' && drag.id===event.pointerId) { updateDrag(event.clientX,event.clientY); finishDrag(true); }
      else if (dragCandidate?.kind==='pointer' && dragCandidate.id===event.pointerId) cancelCandidate();
    });
    window.addEventListener('pointercancel',event=>{
      if (drag?.kind==='pointer' && drag.id===event.pointerId) finishDrag(false);
      else if (dragCandidate?.kind==='pointer' && dragCandidate.id===event.pointerId) cancelCandidate();
    });
    grid.addEventListener('touchstart',event=>{
      if (!drag && !dragCandidate) suppressFavoriteClick=false;
      if (event.touches.length!==1 || event.target.closest('button,a,input')) return;
      const touch=event.changedTouches[0],card=cardAt(event.target);
      if (card && dragStartCandidate(card,touch.clientX,touch.clientY,'touch',touch.identifier)) {
        dragCandidate.timer=setTimeout(()=>{if (dragCandidate?.kind==='touch') beginDrag(dragCandidate.x,dragCandidate.y);},220);
      }
    },{passive:true});
    window.addEventListener('touchmove',event=>{
      const state=drag || dragCandidate;
      if (state?.kind!=='touch') return;
      const touch=[...event.changedTouches].find(t=>t.identifier===state.id);
      if (!touch) return;
      if (drag) {
        if (!event.cancelable) { finishDrag(false); return; }
        event.preventDefault(); updateDrag(touch.clientX,touch.clientY);
      } else if (Math.hypot(touch.clientX-state.x,touch.clientY-state.y)>8) {
        cancelCandidate();
      }
    },{passive:false});
    window.addEventListener('touchend',event=>{
      const state=drag || dragCandidate;
      if (state?.kind!=='touch') return;
      const touch=[...event.changedTouches].find(t=>t.identifier===state.id);
      if (!touch) return;
      if (drag) { if (event.cancelable) event.preventDefault(); updateDrag(touch.clientX,touch.clientY); finishDrag(true); }
      else cancelCandidate();
    },{passive:false});
    window.addEventListener('touchcancel',()=>{ if (drag?.kind==='touch') finishDrag(false); else if (dragCandidate?.kind==='touch') cancelCandidate(); });
    grid.addEventListener('dragstart',event=>event.preventDefault());
    grid.addEventListener('contextmenu',event=>{ if (drag || dragCandidate) event.preventDefault(); });
    window.addEventListener('blur',()=>finishDrag(false));
    window.addEventListener('resize',()=>finishDrag(false));
    document.addEventListener('keydown',event=>{ if (event.key==='Escape' && (drag || dragCandidate)) finishDrag(false); });
    function renderDiscovery() {
      els.discoverGrid.replaceChildren(...stations.map(item=>makeStationCard(item)));
      els.resultsLabel.textContent=stations.length ? `${stations.length} Sender geladen${discoveryFromCache ? ' · lokal gespeichert' : ''}${hasMore ? ' · weitere verfügbar' : ''}` : (discoveryLoaded ? 'Keine Sender gefunden' : 'Bereit zum Suchen');
      els.loadMore.hidden=!hasMore || !stations.length;
      els.loadMore.disabled=isLoading;
    }
    function renderAllCards() {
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
    }
    function showLoadingCards() {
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
    }
    function showSearchMessage(title,message, retry=false) {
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
    }

    function readFilters() {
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
    }
    function updateFilterSummary() {
      const country=els.country.value ? displayCountry({countrycode:els.country.value}) : 'Weltweit';
      const region=els.region.value.trim();
      const extra=[Boolean(els.genre.value),Boolean(els.language.value),Number(els.bitrate.value)>0,
        Boolean(els.httpsOnly.checked),Boolean(els.sort.value && els.sort.value!=='clickcount')].filter(Boolean).length;
      els.filterSummary.textContent=[country,region,extra ? `${extra} weitere${extra===1?'r Filter':' Filter'}` : ''].filter(Boolean).join(' · ');
    }
    function setFiltersExpanded(expanded,restoreFocus=false) {
      els.filterOptions.hidden=!expanded;
      els.filterToggle.setAttribute('aria-expanded',String(expanded));
      if (!expanded && restoreFocus) els.filterToggle.focus({preventScroll:true});
    }
    function updateSortLabel() {
      const map={clickcount:'NACH BELIEBTHEIT',clicktrend:'IM TREND',votes:'NACH BEWERTUNGEN',name:'NAME A–Z',random:'ZUFÄLLIGE REIHENFOLGE'};
      els.sortLabel.textContent=map[els.sort.value] || 'NACH BELIEBTHEIT';
    }
    function isDefaultDiscovery(filters) {
      return filters.countrycode==='DE' && filters.state==='Mecklenburg-Vorpommern' &&
        filters.order==='clickcount' && !filters.name && !filters.tag && !filters.language &&
        !filters.bitrateMin && !filters.is_https;
    }
    function validDiscoveryCache(record) {
      return record?.id===DEFAULT_DISCOVERY_ID && Array.isArray(record.stations) &&
        Number.isFinite(record.savedAt) && Number.isSafeInteger(record.nextOffset) &&
        record.nextOffset>=0 && typeof record.hasMore==='boolean';
    }
    function displayDiscoveryCache(record) {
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
    }
    async function searchStations(reset=true,forceRefresh=false) {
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
    }
    function scheduleSearch() {
      updateFilterSummary();
      clearTimeout(debounceTimer);
      debounceTimer=setTimeout(()=>void searchStations(true),460);
    }
    // Store the mutually exclusive menu state without overwriting other settings.
    function readSettings() {
      try {
        const settings=JSON.parse(window.localStorage.getItem(SETTINGS_KEY));
        if (settings && typeof settings==='object' && !Array.isArray(settings)) return settings;
      } catch { /* Missing, invalid or blocked storage must not block navigation. */ }
      return {};
    }
    function restoreTab() {
      const tab=readSettings().activeTab;
      return menuModes.includes(tab) ? tab : 'favorites';
    }
    function saveSettings(patch) {
      try {
        window.localStorage.setItem(SETTINGS_KEY,JSON.stringify({...readSettings(),...patch}));
      } catch { /* The current session remains usable when storage is blocked. */ }
    }
    const menuTabs=$('menu-tabs');
    const tabButtons=menuModes.map(tab=>$(`menu-tab-${tab}`));
    function setTab(tab,open=true) {
      if (!menuModes.includes(tab)) tab='favorites';
      if (!open || tab!=='favorites') finishDrag(false);
      activeTab=tab;
      menuOpen=open;
      const mode=open ? tab : 'blank';
      els.tabFavorites.dataset.mode=mode;
      els.tabFavorites.setAttribute('aria-expanded',String(open));
      els.tabFavorites.setAttribute('aria-label',`Menü ${open?'ausblenden':'einblenden'}: ${menuLabels[tab]}`);
      els.tabFavorites.title=`Menü ${open?'ausblenden':'einblenden'}`;
      els.menuGlyph.innerHTML=menuIcons[mode];
      menuTabs.hidden=!open;
      tabButtons.forEach((button,index)=>{
        const selected=menuModes[index]===tab;
        button.setAttribute('aria-selected',String(selected));
        button.tabIndex=selected?0:-1;
      });
      els.panelFavorites.hidden=!open || tab!=='favorites';
      els.panelDiscover.hidden=!open || tab!=='discover';
      if (tab!=='discover') setFiltersExpanded(false);
      saveSettings({activeTab:tab,menuOpen:open});
      if (open && tab==='discover' && (discoverySearchPending || (!discoveryLoaded && !isLoading))) void searchStations(true);
    }
    els.tabFavorites.addEventListener('click',()=>setTab(activeTab,!menuOpen));
    tabButtons.forEach((button,index)=>{
      button.addEventListener('click',()=>setTab(menuModes[index]));
      button.addEventListener('keydown',event=>{
        let next;
        if (event.key==='ArrowLeft' || event.key==='ArrowRight') next=1-index;
        else if (event.key==='Home') next=0;
        else if (event.key==='End') next=1;
        else return;
        event.preventDefault(); setTab(menuModes[next]); tabButtons[next].focus();
      });
    });
    $('empty-discover').addEventListener('click',()=>{ setTab('discover'); tabButtons[1].focus(); });

    // Keep both playback paths, the physical knob, and the player slider in sync.
    function applyMediaVolume(media) {
      try { media.volume=volumeValue; } catch { /* Device may only support system volume. */ }
      media.muted=volumeValue===0;
    }
    function restoreVolume() {
      const stored=readSettings().volume;
      return typeof stored==='number' && Number.isFinite(stored) ? Math.max(0,Math.min(1,stored)) : .75;
    }
    function setVolume(value,persist=true) {
      if (!Number.isFinite(value)) return;
      volumeValue=Math.round(Math.max(0,Math.min(1,value))*100)/100;
      const percent=Math.round(volumeValue*100);
      applyMediaVolume(directAudio); applyMediaVolume(analysisAudio);
      els.volume.value=String(volumeValue);
      // One angle drives both the marker and the actual arc endpoint.
      // Avoid SVG dash lengths with non-scaling strokes on resized SVGs.
      const sweep=percent*2.7, angle=sweep-135;
      const point=degrees=>{
        const rad=degrees*Math.PI/180;
        return `${(50+47.5*Math.sin(rad)).toFixed(6)} ${(50-47.5*Math.cos(rad)).toFixed(6)}`;
      };
      const start=point(-135);
      els.volumeRotor.setAttribute('transform',`rotate(${angle} 50 50)`);
      els.volumeRing.setAttribute('d',percent===0 ? `M${start}` : `M${start} A47.5 47.5 0 ${sweep>180?1:0} 1 ${point(angle)}`);
      els.volumeRing.style.visibility=percent===0 ? 'hidden' : 'visible';
      els.volumeDial.setAttribute('aria-valuenow',String(percent));
      els.volumeDial.setAttribute('aria-valuetext',`${percent} Prozent`);
      els.volumeDial.title=`Lautstärke: ${percent} % – nach oben oder unten ziehen`;
      if (persist) saveSettings({volume:volumeValue});
    }
    // Relative vertical slider: 150 CSS pixels cover the full range.
    // Touching the knob never jumps to a new setting. At either limit,
    // reversing direction responds immediately, even after overshooting.
    const VOLUME_DRAG_PIXELS=150;
    els.volumeDial.addEventListener('pointerdown',event=>{
      if (volumeDrag || event.isPrimary===false || event.button!==0) return;
      event.preventDefault();
      els.volumeDial.focus({preventScroll:true});
      volumeDrag={id:event.pointerId,lastY:event.clientY,value:volumeValue};
      els.volumeDial.classList.add('is-adjusting');
      try { els.volumeDial.setPointerCapture(event.pointerId); } catch { /* Window handlers cover the fallback. */ }
    });
    window.addEventListener('pointermove',event=>{
      if (!volumeDrag || event.pointerId!==volumeDrag.id) return;
      const delta=volumeDrag.lastY-event.clientY;
      volumeDrag.lastY=event.clientY;
      if (delta) {
        volumeDrag.value=Math.max(0,Math.min(1,volumeDrag.value+delta/VOLUME_DRAG_PIXELS));
        setVolume(volumeDrag.value,false);
      }
      if (event.cancelable) event.preventDefault();
    },{passive:false});
    function endVolumeDrag(event) {
      if (!volumeDrag || event.pointerId!==volumeDrag.id) return;
      volumeDrag=null;
      els.volumeDial.classList.remove('is-adjusting');
      saveSettings({volume:volumeValue});
      try { if (els.volumeDial.hasPointerCapture(event.pointerId)) els.volumeDial.releasePointerCapture(event.pointerId); } catch {}
    }
    window.addEventListener('pointerup',endVolumeDrag);
    window.addEventListener('pointercancel',endVolumeDrag);
    els.volumeDial.addEventListener('lostpointercapture',endVolumeDrag);
    els.volumeDial.addEventListener('keydown',event=>{
      let value=volumeValue;
      if (event.key==='ArrowRight' || event.key==='ArrowUp') value+=.05;
      else if (event.key==='ArrowLeft' || event.key==='ArrowDown') value-=.05;
      else if (event.key==='PageUp') value+=.1;
      else if (event.key==='PageDown') value-=.1;
      else if (event.key==='Home') value=0;
      else if (event.key==='End') value=1;
      else return;
      event.preventDefault(); setVolume(value);
    });
    els.volumeDial.addEventListener('wheel',event=>{
      if (document.activeElement!==els.volumeDial || !event.deltaY) return;
      event.preventDefault(); setVolume(volumeValue+(event.deltaY<0?.05:-.05));
    },{passive:false});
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

    async function loadCountries() {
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
    }

    // One active media element continues across tabs; optional analysis has a direct-playback fallback.
    function syncMagicEye() {
      const available=Boolean(currentStation && !els.player.hidden);
      const action=playbackRequested ? 'Wiedergabe pausieren' : 'Wiedergabe starten';
      els.magicEye.disabled=!available;
      els.magicEye.setAttribute('aria-label',action);
      els.magicEye.title='Magic Eye: '+action;
      els.magicEyeLight.classList.toggle('is-live',available && lastAudioState==='playing');
      els.magicEyeLight.classList.toggle('is-paused',available && lastAudioState==='paused');
    }
    function playerSetState(next) {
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
    }
    function pauseStopwatch() {
      if (playingSince!==null) elapsedMs += Date.now()-playingSince;
      playingSince=null;
      updateElapsed();
    }
    function resetStopwatch() { elapsedMs=0; playingSince=null; updateElapsed(); }
    function closeHls() {
      if (audioHls) { try { audioHls.destroy(); } catch {} audioHls=null; }
    }
    function updatePlayerArtwork() {
      if (!currentStation) return;
      els.playerArt.replaceWith(makeArtwork(currentStation));
      const newArt=document.querySelector('.player-inner > .art');
      if (newArt) { newArt.id='player-art'; els.playerArt=newArt; }
    }
    function setMediaSession(station) {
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
    }
    function safeStreamUrl(station) {
      return safeUrl(station.url_resolved) || safeUrl(station.url);
    }
    function countClick(station) {
      if (!station.stationuuid) return;
      // The station-click endpoint is part of the documented Radio Browser API.
      void apiGet('url/'+encodeURIComponent(station.stationuuid)).catch(()=>{});
    }
    function pausePlayback() {
      if (!currentStation) return;
      playbackRequested=false; resetRecovery(); teardownStream();
      diagnose('Wiedergabe manuell pausiert'); playerSetState('paused');
    }
    function failPlayback(state,message) {
      playbackRequested=false; resetRecovery(); teardownStream();
      diagnose(state==='paused'?'Browser verlangt erneuten Play-Klick':'Wiedergabe nicht möglich');
      playerSetState(state);
      if (message) showToast(message,true);
    }
    function resumeAudio() {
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
    }
    function togglePlayback() {
      if (!currentStation) return;
      if (playbackRequested) pausePlayback(); else resumeAudio();
    }
    function openStationPlayer(station) {
      // Selecting the current station is not a play/pause action.
      selectStation(station);
    }
    function toggleStation(station) {
      if (currentStation?.stationuuid===station.stationuuid) togglePlayback();
      else { selectStation(station); resumeAudio(); }
    }
    function loadHlsScript() {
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
    }
    async function initializeStream(station, streamUrl, generation) {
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
    }
    function selectStation(station, force=false) {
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
    }
    function closePlayer() {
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
    }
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
    setInterval(()=>checkStreamHealth('Watchdog'),3000);
    window.addEventListener('offline',()=>{ diagnose('Netzwerk offline'); if (playbackRequested) scheduleReconnect('Netzwerk unterbrochen'); });
    window.addEventListener('online',()=>{
      diagnose('Netzwerk online');
      if (playbackRequested && recoveryPending) scheduleReconnect('Netzwerk wieder verfügbar',true);
      else checkStreamHealth('Netzwerk wieder verfügbar');
    });
    window.addEventListener('pageshow',event=>{ if (event.persisted) { diagnose('Seite aus Standby wiederhergestellt'); checkStreamHealth('Pageshow'); } });
    window.addEventListener('focus',()=>checkStreamHealth('Fenster wieder aktiv'));
    document.addEventListener('freeze',()=>diagnose('Browser friert Seite ein'));
    document.addEventListener('resume',()=>{ diagnose('Browser setzt Seite fort'); checkStreamHealth('Standby-Rückkehr'); });
    $('stream-restart').addEventListener('click',restartCurrentStream);
    $('stream-direct-mode').addEventListener('change',()=>{
      compatibilityMode=$('stream-direct-mode').checked;
      saveSettings({directPlayback:compatibilityMode});
      diagnose(compatibilityMode?'Kompatibilitätsmodus manuell eingeschaltet':'Automatische Audiowahl eingestellt');
      if (currentStation) {
        spectrumBypassed=false; lastAnalysisFailureAt=null;
        if (playbackRequested) restartCurrentStream();
      }
      renderDiagnostics();
    });
    $('stream-diagnostics-clear').addEventListener('click',()=>{
      diagnosticEntries=[];
      try { window.localStorage.removeItem(DIAG_KEY); } catch {}
      renderDiagnostics();
    });
    $('stream-diagnostics-copy').addEventListener('click',async()=>{
      const field=$('stream-diagnostics-log');
      try {
        if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
        await navigator.clipboard.writeText(field.value);
        showToast('Diagnoseprotokoll kopiert.');
      } catch {
        field.focus(); field.select();
        try { if (document.execCommand('copy')) { showToast('Diagnoseprotokoll kopiert.'); return; } } catch {}
        showToast('Protokoll markiert. Bitte manuell kopieren.');
      }
    });
    diagnose('Radio v24 gestartet ('+(navigator.onLine===false?'offline':'online')+')');
    document.addEventListener('keydown',event=>{
      if (event.defaultPrevented || event.code!=='Space' || !currentStation || event.repeat || drag || els.radioInfo.hasAttribute('open') || els.labelDialog.open) return;
      if (document.activeElement===els.volumeDial || ['INPUT','SELECT','TEXTAREA','BUTTON'].includes(document.activeElement?.tagName)) return;
      event.preventDefault(); togglePlayback();
    });

    async function initialize() {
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
    }
    window.addEventListener('pagehide',event=>{
      if (event.persisted) return;
      for (const url of favoriteArtUrls.values()) URL.revokeObjectURL(url);
    });
    databaseReady=initialize();
    setTab(restoreTab(),readSettings().menuOpen ?? (readSettings().activeTab!==null));
  })();
