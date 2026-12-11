'use strict';

// Drag-and-drop und Touch-Sortierung der Favoriten.
// Each drop targets a fixed grid slot, in reading order. Preview and commit use the same index.
// Mouse/pen: drag any non-interactive part of the tile. Touch: hold the tile briefly, then drag.
const grid=els.favoritesGrid;
const cardAt=target=>target.closest?.('.sortable-favorite');
const dragStartCandidate = function dragStartCandidate(card,x,y,kind,id) {
  if (drag || dragCandidate || grid.children.length<2) return false;
  dragCandidate={card,x,y,kind,id,timer:null};
  return true;
};
const beginDrag = function beginDrag(x,y) {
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
};
const nearestSlot = function nearestSlot(slots,x,y) {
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
};
const updateDrag = function updateDrag(x,y) {
  if (!drag) return;
  drag.px=x; drag.py=y;
  drag.ghost.style.transform=`translate3d(${x-drag.dx}px,${y-drag.dy}px,0)`;
  const index=nearestSlot(drag.slots,x+window.scrollX,y+window.scrollY);
  if (index===drag.to) return;
  drag.to=index;
  const others=[...grid.children].filter(card=>card!==drag.card);
  grid.insertBefore(drag.card,others[index] || null);
};
const dragScroll = function dragScroll() {
  if (!drag) return;
  const edge=65, playerTop=els.player.hidden ? window.innerHeight : els.player.getBoundingClientRect().top;
  const speed=drag.py<edge ? -Math.ceil((edge-drag.py)/5) : drag.py>playerTop-edge ? Math.ceil((drag.py-playerTop+edge)/5) : 0;
  if (speed) window.scrollBy({top:Math.max(-24,Math.min(24,speed)),behavior:'instant'});
  updateDrag(drag.px,drag.py);
  drag.frame=requestAnimationFrame(dragScroll);
};
const cancelCandidate = function cancelCandidate() {
  if (!dragCandidate) return;
  clearTimeout(dragCandidate.timer); dragCandidate=null;
  if (!drag && favoritesRenderPending) renderFavorites();
};
const finishDrag = function finishDrag(commit) {
  cancelCandidate();
  if (!drag) return;
  const {card,ghost,frame,to,px,py}=drag;
  cancelAnimationFrame(frame); ghost.remove();
  card.classList.remove('drag-placeholder'); grid.classList.remove('is-sorting');
  const bounds=grid.getBoundingClientRect();
  commit=commit && px>=bounds.left-18 && px<=bounds.right+18 && py>=bounds.top-18 && py<=bounds.bottom+18;
  drag=null;
  if (!commit || !moveFavoriteTo(card.dataset.stationId,to)) renderFavorites();
};
// A drag must never activate the tile through the subsequent synthesized click.

const bindSorting = function bindSorting() {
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
};
