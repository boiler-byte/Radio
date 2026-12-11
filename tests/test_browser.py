"""Chromium regression tests with mocked media/network; no live radio or HTTP server.
Loads every script as a separate classic script in the order of index.html.
"""
from playwright.sync_api import sync_playwright
from test_structure import ROOT, assets, relative_path
import os
import base64
import re

mock='''(() => {
 let online=true; Object.defineProperty(navigator,'onLine',{get:()=>online}); window.setOnline=v=>{online=v; window.dispatchEvent(new Event(v?'online':'offline'));};
 const map=new WeakMap(); const get=m=>{if(!map.has(m))map.set(m,{paused:true,time:0,error:null,ended:false,ready:0,loads:0,plays:0});return map.get(m)};
 const proto=HTMLMediaElement.prototype; proto.canPlayType=()=>"";
 for(const [prop,key] of Object.entries({paused:'paused',currentTime:'time',error:'error',ended:'ended',readyState:'ready'})) Object.defineProperty(proto,prop,{configurable:true,get(){return get(this)[key]},set(v){get(this)[key]=v}});
 proto.load=function(){const s=get(this);s.loads++;s.paused=true;s.time=0;s.ready=0;s.error=null;s.ended=false;};
 proto.play=function(){const s=get(this);s.plays++; if(window.blockPlay)return Promise.reject(new DOMException('blocked','NotAllowedError'));s.paused=false;s.ready=4;if(!window.hangPlay)this.dispatchEvent(new Event('playing'));return Promise.resolve()};
 proto.pause=function(){const s=get(this);if(!s.paused){s.paused=true;this.dispatchEvent(new Event('pause'))}};
 window.mediaMock=get;
 const store=new Map(); Object.defineProperty(window,'localStorage',{value:{getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)}});
 window.fetch=async()=>new Response('[]',{headers:{'Content-Type':'application/json'}});
 class MockContext extends EventTarget{constructor(){super();this.state='running';this.sampleRate=44100;this.destination={}}createAnalyser(){return {frequencyBinCount:2048,connect(){},getFloatFrequencyData(a){a.fill(-50)}}}createMediaElementSource(){return {connect(){}}}resume(){if(window.hangContext)return new Promise(()=>{});this.state='running';return Promise.resolve()} }
 window.AudioContext=MockContext;
})();'''
with sync_playwright() as pw:
 executable=os.environ.get('CHROMIUM_PATH')
 b=pw.chromium.launch(**({'executable_path':executable} if executable else {}),args=['--no-sandbox'])
 ctx=b.new_context(service_workers='block',viewport={'width':375,'height':750})
 page=ctx.new_page(); errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
 page.clock.install()
 page.set_content(re.sub(r'<script[^>]*>.*?</script>|<link[^>]*>', '', (ROOT/'index.html').read_text(encoding='utf-8'),flags=re.S))
 page.evaluate(mock)
 image_data="data:image/webp;base64,"+base64.b64encode((ROOT/"radio.webp").read_bytes()).decode("ascii")
 page.locator(".hero-image").evaluate("async (image,src)=>{image.src=src;await image.decode()}",image_data)
 for href in assets().styles:
  page.add_style_tag(content=(ROOT/relative_path(href)).read_text(encoding='utf-8'))
 for href,_ in assets().scripts:
  page.add_script_tag(content=(ROOT/relative_path(href)).read_text(encoding='utf-8'))
 page.evaluate("""window.testRadio={select:(name='A',hls=0)=>selectStation(normalizeStation({stationuuid:name,name,url:'https://stream.test/'+name+(hls?'.m3u8':'.mp3'),hls,codec:'MP3'})), resumeAudio,pausePlayback,closePlayer,checkStreamHealth, restartCurrentStream, state:()=>({state:lastAudioState,requested:playbackRequested,retry:retryCount,pending:recoveryPending,station:currentStation?.name,media:els.audio.id,volume:els.audio.volume,elapsed:elapsedMs,log:diagnosticEntries.slice(),generation:streamGeneration}), audio:()=>els.audio, context:()=>spectrumContext};""")
 page.wait_for_function('!!window.testRadio'); assert not errors,errors
 def ev(s):return page.evaluate(s)
 def st():return ev('testRadio.state()')
 def expect(**kw):
  state=st(); assert all(state[k]==v for k,v in kw.items()),(kw,state)
 def tick(ms):page.clock.run_for(ms)
 def event(e,props=''):
  ev(f'(()=>{{const m=testRadio.audio();{props};m.dispatchEvent(new Event("{e}"));}})()')
 def start(name):ev(f'testRadio.select("{name}");testRadio.resumeAudio()');expect(state='playing',requested=True)
 def report(name):print('PASS',name,flush=True)
 # Direct mode persistent via actual settings control.
 page.locator('#api-status').click();page.locator('.stream-diagnostics summary').click();page.locator('#stream-direct-mode').check();page.locator('#radio-info-close').click();start('A');expect(media='stream-audio');report('start + manual direct mode')
 event('waiting','m.readyState=1');expect(state='loading');tick(20000);expect(state='playing',retry=1,station='A');report('waiting -> watchdog -> hard reconnect')
 event('ended','m.ended=true');expect(state='reconnecting',pending=True);tick(3100);expect(state='playing',retry=2);report('ended -> next backoff')
 ev('testRadio.audio().pause()');expect(state='reconnecting');tick(5100);expect(state='playing',retry=3);report('unexpected pause')
 event('error','m.error={code:2}');expect(state='reconnecting');ev('testRadio.pausePlayback()');tick(11000);expect(state='paused',requested=False,pending=False,retry=0);report('manual pause cancels queued retry')
 ev('testRadio.resumeAudio()');expect(state='playing');ev('setOnline(false)');expect(state='reconnecting',pending=True);tick(35000);expect(state='reconnecting',retry=0);ev('setOnline(true)');tick(50);expect(state='playing',retry=1);report('offline waits, online immediate recovery')
 # Simulate continuously progressing playback: no retry, reset backoff after 30s.
 for _ in range(12):
  ev('testRadio.audio().currentTime+=3;testRadio.audio().dispatchEvent(new Event("timeupdate"))');tick(3000)
 expect(state='playing',retry=0);report('healthy stream remains intact, stable reset')
 event('error','m.error={code:2}');expect(state='reconnecting');start('B');tick(1100);expect(state='playing',station='B',retry=0);report('station switch cancels stale retry')
 ev('testRadio.audio().pause()');expect(state='reconnecting');ev('testRadio.closePlayer()');tick(1100);expect(state='idle',requested=False,pending=False);report('stop cancels stale retry')
 # Switch auto mode, then fail graph. Existing EQ controls remain unchanged.
 page.locator('#api-status').click();page.locator('#stream-direct-mode').uncheck();page.locator('#radio-info-close').click();start('C');expect(media='stream-audio-analysis');event('error','m.error={code:2}');expect(state='playing',media='stream-audio');report('analysis media failure -> direct fallback')
 start('D');expect(media='stream-audio-analysis');ev('window.hangContext=true;testRadio.context().state="suspended";testRadio.context().dispatchEvent(new Event("statechange"))');tick(1900);expect(state='playing',media='stream-audio');report('suspended AudioContext -> direct fallback')
 ev('window.hangContext=false;testRadio.context().state="running"');start('E');expect(media='stream-audio-analysis');event('ended','m.ended=true');tick(1100);expect(state='playing',media='stream-audio-analysis',retry=1);event('ended','m.ended=true');tick(3100);expect(state='playing',media='stream-audio',retry=2);report('repeated recovery uses direct mode')
 ev('testRadio.pausePlayback();window.blockPlay=true;testRadio.resumeAudio()');tick(20);expect(state='paused',requested=False);report('autoplay rejection stops retries')
 ev('window.blockPlay=false');page.locator('#api-status').click();page.locator('#stream-restart').click();expect(state='playing',station='E');assert 'Manueller Neustart' in page.locator('#stream-diagnostics-log').input_value();assert len(st()['log'])<=150;report('manual restart and diagnostic log')
 page.locator('#stream-diagnostics-clear').click();assert page.locator('#stream-diagnostics-log').input_value()=='';report('clear local log')
 page.locator('#radio-info-close').click()
 # Rapid failures exercise all backoff delays and the 30s ceiling.
 ev('testRadio.closePlayer();document.getElementById("stream-direct-mode").checked=true;document.getElementById("stream-direct-mode").dispatchEvent(new Event("change"))');start('F')
 for i,d in enumerate([1000,3000,5000,10000,30000,30000]):
  event('ended','m.ended=true');expect(state='reconnecting');tick(d-200);expect(state='reconnecting');tick(250);expect(state='playing',retry=i+1)
 report('all six retry delays including 30s cap')
 # Simulate page suspended with no JS timer ticks: check on visibility/focus.
 ev('testRadio.closePlayer()');start('G');page.clock.fast_forward(20000);ev('window.dispatchEvent(new Event("focus"))');expect(state='reconnecting');tick(1100);expect(state='playing');report('standby recovery')
 # HLS callbacks from an old generation must not resurrect the previous sender.
 ev('''window.Hls=class{static Events={MEDIA_ATTACHED:'a',MANIFEST_PARSED:'m',ERROR:'e'};static isSupported(){return true}constructor(){this.handlers={};window.fakeHls=this}on(k,f){this.handlers[k]=f}attachMedia(){this.handlers.a()}loadSource(){}destroy(){this.destroyed=true}};testRadio.select('HLS',1);testRadio.resumeAudio()''');tick(10);expect(state='loading');ev('window.oldHls=window.fakeHls;oldHls.handlers.m()');expect(state='playing');ev('oldHls.handlers.e(null,{fatal:true})');expect(state='reconnecting');tick(1100);expect(state='loading');ev('window.fakeHls.handlers.m()');expect(state='playing');start('I');ev('oldHls.handlers.m();oldHls.handlers.e(null,{fatal:true})');expect(state='playing',station='I');report('HLS fatal error, rebuild, stale callbacks ignored')
 # Tabs, empty favorite strip and volume synchronization at narrow widths.
 ev('testRadio.closePlayer();setTab("favorites",true)');page.locator('#tab-favorites').click();assert page.locator('#menu-tabs').is_hidden();page.locator('#tab-favorites').click();assert page.locator('#panel-favorites').is_visible();page.locator('#menu-tab-discover').click();assert page.locator('#panel-discover').is_visible();page.locator('#tab-favorites').click();page.locator('#tab-favorites').click();assert page.locator('#panel-discover').is_visible();report('menu toggle preserves selected tab')
 for tab in ['favorites','discover']:
  ev(f'setTab("{tab}",true)'); glyph=page.locator('#menu-glyph'); original=glyph.inner_html(); assert '<svg' in original
  button=page.locator('#tab-favorites'); button.click(); assert glyph.inner_html()==''; assert button.is_enabled(); assert button.get_attribute('aria-expanded')=='false'
  button.click(); assert glyph.inner_html()==original; assert button.get_attribute('aria-expanded')=='true'
 report('menu glyph empty when closed; restored for both tabs')
 # Photographic knob coordinates remain invariant under cropping and scaling.
 for width in [320,375,430,768,1200]:
  page.set_viewport_size({'width':width,'height':750})
  for opened in [False,True]:
   ev(f'setTab("favorites",{str(opened).lower()})')
   button=page.locator('#tab-favorites'); glyph=page.locator('#menu-glyph')
   page.mouse.move(0,0); tick(250)
   image=page.locator('.hero-image').bounding_box(); rect=button.bounding_box(); before=glyph.bounding_box()
   assert abs((rect['x']+rect['width']/2-image['x'])/image['width']-349.5/1409)<.001
   assert abs((rect['y']+rect['height']/2-image['y'])/image['height']-621/889)<.001
   assert abs(rect['width']/image['width']-144/1409)<.001
   assert abs(rect['height']/image['height']-148/889)<.001
   button.hover(); tick(250); after=glyph.bounding_box()
   assert all(abs(before[k]-after[k])<.05 for k in before),(width,opened,before,after)
   assert glyph.evaluate('(el)=>getComputedStyle(el).transform')=='none'
 report('menu knob: alignment and no hover transform at five widths, both states')

 ev('setTab("favorites",false)');page.locator('.preset-empty').click();assert page.locator('#panel-discover').is_visible();report('empty preset opens discovery')
 for width in [320,375,430,768,1200]:
  page.set_viewport_size({'width':width,'height':750})
  for percent in [0,25,50,55,67,75,100]:
   result=ev(f"""(() => {{setVolume({percent}/100);const path=els.volumeRing;const point=path.getPointAtLength(path.getTotalLength());const angle={percent}*2.7-135;const expected=[50+47.5*Math.sin(angle*Math.PI/180),50-47.5*Math.cos(angle*Math.PI/180)];return [Number(els.volumeDial.getAttribute('aria-valuenow'))=== {percent},els.volumeRotor.getAttribute('transform')===`rotate(${{angle}} 50 50)`,Math.hypot(point.x-expected[0],point.y-expected[1])<.01,directAudio.volume=== {percent}/100,analysisAudio.volume=== {percent}/100];}})()""")
   assert all(result),(width,percent,result)
 report('volume: 35 width/value combinations')
 # Exercise actual favorite operations in session storage (IndexedDB persistence is not covered here).
 ev('''async()=>{await databaseReady;await toggleFavorite(normalizeStation({stationuuid:"fav-a",name:"NDR 1",url:"https://stream.test/a"}));await toggleFavorite(normalizeStation({stationuuid:"fav-b",name:"NDR 2",url:"https://stream.test/b"}));}''')
 assert ev('orderedFavorites().map(s=>s.stationuuid)')==['fav-a','fav-b']; assert ev('moveFavoriteTo("fav-b",0)'); assert ev('orderedFavorites().map(s=>s.stationuuid)')==['fav-b','fav-a']; assert ev('savePresetLabel("fav-b","Test 2")'); assert ev('presetLabel(favoriteMap.get("fav-b"))')=='TEST 2'; ev('toggleFavorite(favoriteMap.get("fav-a"))'); assert ev('orderedFavorites().map(s=>s.stationuuid)')==['fav-b']; report('favorites: add, sort, relabel and remove in session')
 # Preset count controls only the strip and persists in existing settings.
 ev('setTab("favorites",true)')
 select=page.locator('#preset-count'); assert select.input_value()=='5'
 assert page.locator('.preset-count-note').inner_text().startswith('Die ersten')
 ev('''()=>{for(let i=0;i<6;i++){const id='extra-'+i;favoriteMap.set(id,{...normalizeStation({stationuuid:id,name:id,url:'https://stream.test/'+id}),position:i+1});}renderFavorites();}''')
 for count in [1,2,3,4,5]:
  select.select_option(str(count)); assert page.locator('#favorite-presets .preset-button').count()==count
  assert ev('Array.from(els.favoritePresets.children,b=>b.dataset.stationId)')==ev(f'orderedFavorites().slice(0,{count}).map(s=>s.stationuuid)')
  assert page.locator('#favorites-grid .station-card').count()==7
  assert ev('readSettings().presetCount')==count
 select.select_option('1'); assert page.locator('#preset-count-prefix').inner_text()=='Der erste'
 assert page.locator('#preset-count-suffix').inner_text().startswith('Sender wird ')
 ev('presetCount=5;bindPresetCount();renderFavorites()'); assert select.input_value()=='1'; assert page.locator('.preset-button').count()==1
 assert ev('[0,6,null,"bad",2.5].every(v=>normalizePresetCount(v)===5)')
 ev('favoriteMap.clear();renderFavorites()'); assert page.locator('.preset-empty').is_visible(); select.select_option('3'); assert page.locator('.preset-empty').is_visible()
 report('preset count: all five options, ordering, settings restore, empty strip')
 print('PAGE ERRORS',errors); assert not errors
 b.close()
