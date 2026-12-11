'use strict';

// Sender-Kurzlabels, Label-Dialog und mechanische Tastengeräusche.
// A short, distinct mechanical snap: spring attack, switch contact, housing resonance.
const mechanicalClick = function mechanicalClick() {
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
};
const pressPreset = function pressPreset(button) {
  button.classList.remove('key-strike');
  void button.offsetWidth;
  button.classList.add('key-strike');
  mechanicalClick();
};

const PRESET_LABEL_MAX=8;
const cleanPresetLabel = function cleanPresetLabel(value) {
  const clean=String(value ?? '').normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu,' ').replace(/\s+/gu,' ').trim().toLocaleUpperCase('de-DE');
  return [...clean].slice(0,PRESET_LABEL_MAX).join('').trim();
};
const automaticPresetLabel = function automaticPresetLabel(station) {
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
};
const presetLabel = function presetLabel(station) {
  return cleanPresetLabel(station.shortLabel) || automaticPresetLabel(station);
};
const openLabelEditor = function openLabelEditor(id,opener) {
  const station=favoriteMap.get(id);
  if (!station || els.labelDialog.open) return;
  editingLabelId=id; labelOpener=opener;
  els.labelStation.textContent=station.name;
  els.labelInput.value=presetLabel(station);
  els.labelInput.placeholder=automaticPresetLabel(station);
  els.labelDialog.showModal();
  els.labelInput.focus(); els.labelInput.select?.();
};
const savePresetLabel = async function savePresetLabel(id,value) {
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
};
const updateLabelEditButton = function updateLabelEditButton(button,station) {
  button.textContent=`${presetLabel(station)} · ✎`;
  button.title='Tastenbeschriftung ändern';
  button.setAttribute('aria-label',`Kurzlabel für ${station.name} ändern: ${presetLabel(station)}`);
};

const bindLabelEditor = function bindLabelEditor() {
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
};

// Native Auswahl: auch auf älteren Touch-Geräten bedienbar.
const normalizePresetCount = function normalizePresetCount(value) {
  const count = Number(value);
  return Number.isInteger(count) && count >= 1 && count <= 5 ? count : 5;
};
const bindPresetCount = function bindPresetCount() {
  const select = $('preset-count');
  const update = value => {
    presetCount = normalizePresetCount(value);
    select.value = String(presetCount);
    $('preset-count-prefix').textContent = presetCount === 1 ? 'Der erste' : 'Die ersten';
    $('preset-count-suffix').textContent = presetCount === 1 ? 'Sender wird in der Radio-Knopfleiste dargestellt.' : 'Sender werden in der Radio-Knopfleiste dargestellt.';
  };
  update(readSettings().presetCount);
  select.addEventListener('change', () => {
    update(select.value);
    saveSettings({presetCount});
    renderFavoritePresets(orderedFavorites());
  });
};
