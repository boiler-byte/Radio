'use strict';

// Radio-Info, Status, Toast und Hörzeitanzeige.
const setApiStatus = function setApiStatus(mode, label) {
  els.apiStatus.dataset.status = mode;
  els.apiStatusText.textContent = label;
};

const openInfoDialog = function openInfoDialog() {
  if (typeof els.radioInfo.showModal==='function') els.radioInfo.showModal();
  else { els.radioInfo.setAttribute('open',''); els.radioInfo.classList.add('legacy-dialog'); }
};
const closeInfoDialog = function closeInfoDialog() {
  if (typeof els.radioInfo.close==='function') els.radioInfo.close();
  else { els.radioInfo.removeAttribute('open'); els.radioInfo.classList.remove('legacy-dialog'); els.apiStatus.focus(); }
};

const showToast = function showToast(message, isError = false) {
  clearTimeout(toastTimer);
  els.toast.textContent = message;
  els.toast.classList.toggle('is-error', isError);
  els.toast.classList.add('show');
  toastTimer = setTimeout(() => els.toast.classList.remove('show'), 4400);
};
const formatElapsed = function formatElapsed(milliseconds) {
  const total = Math.max(0, Math.floor(milliseconds / 1000));
  const seconds = String(total % 60).padStart(2, '0');
  const mins = Math.floor(total / 60);
  if (mins >= 60) return `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2,'0')}:${seconds}`;
  return `${String(mins).padStart(2,'0')}:${seconds}`;
};
const updateElapsed = function updateElapsed() {
  const duration = elapsedMs + (playingSince === null ? 0 : Date.now() - playingSince);
  els.playerElapsed.textContent = formatElapsed(duration);
};

const bindInfoDialog = function bindInfoDialog() {
  // The info dialog is available in every API status, including offline.
  els.apiStatus.addEventListener('click',()=>{
    if (!els.radioInfo.hasAttribute('open')) { renderDiagnostics(); openInfoDialog(); }
  });

  els.radioInfoClose.addEventListener('click',closeInfoDialog);
  els.radioInfo.addEventListener('click',event=>{
    if (event.target!==els.radioInfo) return;
    const rect=els.radioInfo.getBoundingClientRect();
    if (event.clientX<rect.left || event.clientX>rect.right || event.clientY<rect.top || event.clientY>rect.bottom) closeInfoDialog();
  });
  els.radioInfo.addEventListener('close',()=>els.apiStatus.focus({preventScroll:true}));
};

const bindElapsedClock = function bindElapsedClock() {
  setInterval(updateElapsed, 1000);
  updateElapsed();
};
