'use strict';

// Lokales Diagnoseprotokoll und Kompatibilitätsmodus.
const DIAG_KEY='weltwelleRadioStreamDiagnosticsV24', DIAG_LIMIT=150;
let diagnosticEntries=[];
try {
  const stored=JSON.parse(window.localStorage.getItem(DIAG_KEY));
  if (Array.isArray(stored)) diagnosticEntries=stored.filter(x=>typeof x==='string').slice(-DIAG_LIMIT);
} catch { /* Diagnostics must not block playback. */ }
const renderDiagnostics = function renderDiagnostics() {
  $('stream-diagnostics-log').value=diagnosticEntries.join('\n');
  $('stream-diagnostics-mode').textContent=compatibilityMode ? 'Direkt (manuell)' :
    spectrumBypassed || spectrumGraphFailed ? 'Direkt (automatischer Fallback)' :
    els.audio===analysisAudio ? 'Web Audio / EQ' : 'Automatisch (direkt)';
  $('stream-restart').disabled=!currentStation;
  $('stream-direct-mode').checked=compatibilityMode;
};
const diagnose = function diagnose(message) {
  // No URLs, tokens, IP addresses or external uploads. Keep a bounded local log.
  diagnosticEntries.push(new Date().toISOString().replace('T',' ').slice(0,19)+' UTC · '+message);
  if (diagnosticEntries.length>DIAG_LIMIT) diagnosticEntries.splice(0,diagnosticEntries.length-DIAG_LIMIT);
  try { window.localStorage.setItem(DIAG_KEY,JSON.stringify(diagnosticEntries)); } catch {}
  if (els.radioInfo.hasAttribute('open')) renderDiagnostics();
};

const bindDiagnostics = function bindDiagnostics() {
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
};
