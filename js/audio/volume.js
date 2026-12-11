'use strict';

// Lautstärke, SVG-Drehregler und Zeigerinteraktionen.
// Keep both playback paths, the physical knob, and the player slider in sync.
const applyMediaVolume = function applyMediaVolume(media) {
  try { media.volume=volumeValue; } catch { /* Device may only support system volume. */ }
  media.muted=volumeValue===0;
};
const restoreVolume = function restoreVolume() {
  const stored=readSettings().volume;
  return typeof stored==='number' && Number.isFinite(stored) ? Math.max(0,Math.min(1,stored)) : .75;
};
const setVolume = function setVolume(value,persist=true) {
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
};
// Relative vertical slider: 150 CSS pixels cover the full range.
// Touching the knob never jumps to a new setting. At either limit,
// reversing direction responds immediately, even after overshooting.
const VOLUME_DRAG_PIXELS=150;

const endVolumeDrag = function endVolumeDrag(event) {
  if (!volumeDrag || event.pointerId!==volumeDrag.id) return;
  volumeDrag=null;
  els.volumeDial.classList.remove('is-adjusting');
  saveSettings({volume:volumeValue});
  try { if (els.volumeDial.hasPointerCapture(event.pointerId)) els.volumeDial.releasePointerCapture(event.pointerId); } catch {}
};

const bindVolume = function bindVolume() {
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
};
