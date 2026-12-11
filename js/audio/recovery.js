'use strict';

// Wiedergabewunsch, Reconnect-Backoff, Watchdog und Netzwerk-/Standby-Ereignisse.
// Playback intent is independent of the media element's actual state.
const RETRY_DELAYS=[1000,3000,5000,10000,30000];
const STALL_MS=15000, STABLE_MS=30000;
let retryTimer=null, retryCount=0, recoveryPending=false;
let lastAnalysisFailureAt=null;
const ANALYSIS_FAILURE_WINDOW=15*60*1000;
let lastProgressAt=0, lastMediaTime=null, stableSince=null;
let compatibilityMode=readSettings().directPlayback===true;

const clearRetryTimer = function clearRetryTimer() {
  if (retryTimer!==null) clearTimeout(retryTimer);
  retryTimer=null;
};
const resetRecovery = function resetRecovery() {
  clearRetryTimer(); retryCount=0; recoveryPending=false;
  lastProgressAt=0; lastMediaTime=null; stableSince=null;
};
const armProgressWatch = function armProgressWatch() {
  lastProgressAt=Date.now(); lastMediaTime=null; stableSince=null;
};
const teardownStream = function teardownStream() {
  // Invalidate pending play promises, HLS callbacks and graph-resume checks
  // before releasing the old transport. Do not clear the station or elapsed time.
  ++streamGeneration; ++playAttempt;
  streamReady=false; streamStarted=false;
  pauseStopwatch(); clearActiveAudio();
  els.audio=directAudio; applyMediaVolume(directAudio);
  lastProgressAt=0; lastMediaTime=null; stableSince=null;
};
const scheduleReconnect = function scheduleReconnect(reason, immediate=false) {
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
};
const restartCurrentStream = function restartCurrentStream() {
  if (!currentStation) return;
  resetRecovery(); teardownStream();
  diagnose('Manueller Neustart');
  // Call play in the original click gesture, important for mobile autoplay.
  resumeAudio();
};
const noteMediaProgress = function noteMediaProgress() {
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
};
const markStreamPlaying = function markStreamPlaying() {
  if (lastAudioState!=='playing') diagnose('Wiedergabe läuft ('+(els.audio===analysisAudio?'Web Audio':'direkt')+')');
  if (playingSince===null) playingSince=Date.now();
  document.title=`${currentStation.name} · Radio`;
  playerSetState('playing');
};
const checkStreamHealth = function checkStreamHealth(reason) {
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
};

const bindRecoveryEvents = function bindRecoveryEvents() {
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
};
