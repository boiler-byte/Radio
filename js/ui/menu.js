'use strict';

// Favoriten-/Entdecken-Tabs und Menü-Drehknopf.
const menuTabs=$('menu-tabs');
const tabButtons=menuModes.map(tab=>$(`menu-tab-${tab}`));
const setTab = function setTab(tab,open=true) {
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
};

const bindMenu = function bindMenu() {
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
};
