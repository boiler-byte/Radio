'use strict';

// Web-Audio-Graph, EQ-Visualisierung, direkte Audio-Ausweichroute.
// Use a separate CORS-enabled element for Web Audio. Never attach the
// ordinary playback element to a MediaElementAudioSourceNode: a server
// without CORS permission would otherwise turn its audio into silence.
const directAudio=els.audio, analysisAudio=$('stream-audio-analysis');
const frequencyBands=[[40,250],[250,2000],[2000,12000]];
let spectrumContext=null, spectrumAnalyser=null, spectrumSource=null, spectrumBins=null;
const spectrumModes=['left-right','inside-out','outside-in','off'];
const defaultSpectrumMode='inside-out';
const spectrumLabels={'left-right':'links nach rechts','inside-out':'innen nach außen','outside-in':'außen nach innen',off:'aus'};
const restoreSpectrumMode = function restoreSpectrumMode() {
  const settings=readSettings();
  // Preserve explicit mode choices and the legacy off preference.
  return spectrumModes.includes(settings.spectrumMode) ? settings.spectrumMode : settings.spectrumVisible===false ? 'off' : defaultSpectrumMode;
};
let spectrumMode=restoreSpectrumMode();
let spectrumFrame=null, spectrumLevels=[0,0,0], spectrumLastSignal=0;
let spectrumBypassed=false, clickCounted=false;
let spectrumResumeTimer=null, spectrumResumeEpoch=0, spectrumGraphFailed=false;

const setSpectrumLevels = function setSpectrumLevels(levels) {
  levels.forEach((value,i)=>{
    const transform=`scaleX(${value.toFixed(3)})`;
    els.spectrumBars[i].style.transform=transform;
    els.spectrumMirrors[i].style.transform=transform;
  });
};
const setSpectrumStatus = function setSpectrumStatus(state) {
  // Keep the internal analyser state; no separate status text in the UI.
  els.spectrum.dataset.state=state;
};
const restingSpectrumStatus = function restingSpectrumStatus() {
  if (lastAudioState==='playing') {
    if (!spectrumAllowed()) return 'reduced';
    if (document.hidden) return 'hidden';
    if (els.audio!==analysisAudio || spectrumGraphFailed) return 'unavailable';
    return 'waiting';
  }
  return ['idle','paused','loading','reconnecting','error'].includes(lastAudioState) ? lastAudioState : 'idle';
};
const stopSpectrum = function stopSpectrum() {
  if (spectrumFrame!==null) cancelAnimationFrame(spectrumFrame);
  spectrumFrame=null; spectrumLevels=[0,0,0]; spectrumLastSignal=0;
  setSpectrumLevels(spectrumLevels);
  els.spectrum.classList.remove('is-active');
  setSpectrumStatus(restingSpectrumStatus());
};
const spectrumAllowed = function spectrumAllowed() {
  return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
};
const spectrumRunning = function spectrumRunning() {
  return spectrumMode!=='off' && !spectrumGraphFailed && els.audio===analysisAudio && spectrumContext?.state==='running' && spectrumAnalyser &&
    lastAudioState==='playing' && playbackRequested && !analysisAudio.paused && !document.hidden && spectrumAllowed();
};
const drawSpectrum = function drawSpectrum() {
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
};
const syncSpectrum = function syncSpectrum() {
  if (!spectrumRunning()) { stopSpectrum(); return; }
  if (spectrumFrame!==null) return;
  els.spectrum.classList.add('is-active');
  spectrumLastSignal=Date.now();
  setSpectrumStatus('waiting');
  spectrumFrame=requestAnimationFrame(drawSpectrum);
};
// Display preference only: keep the current audio element and Web Audio
// graph connected, so toggling never restarts or mutes a running stream.
const nextSpectrumMode = function nextSpectrumMode() {
  return spectrumModes[(spectrumModes.indexOf(spectrumMode)+1)%spectrumModes.length];
};
const setSpectrumMode = function setSpectrumMode(mode, persist=true) {
  spectrumMode=spectrumModes.includes(mode)?mode:defaultSpectrumMode;
  els.spectrum.dataset.mode=spectrumMode;
  els.spectrum.hidden=spectrumMode==='off';
  const current=spectrumLabels[spectrumMode], next=spectrumLabels[nextSpectrumMode()];
  els.spectrumToggle.setAttribute('aria-label',`EQ-Anzeige: ${current}. Nächster Modus: ${next}.`);
  els.spectrumToggle.title=`EQ: ${current} → ${next}`;
  syncSpectrum();
  if (persist) saveSettings({spectrumMode,spectrumVisible:spectrumMode!=='off'});
};
const clearSpectrumResumeTimer = function clearSpectrumResumeTimer() {
  if (spectrumResumeTimer!==null) clearTimeout(spectrumResumeTimer);
  spectrumResumeTimer=null; ++spectrumResumeEpoch;
};
const resumeSpectrumContext = function resumeSpectrumContext() {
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
};
const prepareSpectrum = function prepareSpectrum() {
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
};
const clearActiveAudio = function clearActiveAudio() {
  clearSpectrumResumeTimer();
  closeHls();
  els.audio.pause();
  els.audio.removeAttribute('src');
  els.audio.load();
  stopSpectrum();
};
const fallbackToDirectAudio = function fallbackToDirectAudio() {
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
};

const bindSpectrumLifecycle = function bindSpectrumLifecycle() {
  document.addEventListener('visibilitychange',()=>{
    syncSpectrum();
    diagnose(document.hidden?'App im Hintergrund':'App wieder sichtbar');
    if (!document.hidden) checkStreamHealth('Rückkehr zur App');
  });
  window.matchMedia?.('(prefers-reduced-motion: reduce)').addEventListener?.('change',syncSpectrum);
};
