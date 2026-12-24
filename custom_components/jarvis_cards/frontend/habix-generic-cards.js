// Habix Cards — camera / preset chips / status
const JG_COLORS={red:["244,67,54","#ef5350"],green:["76,175,80","#66bb6a"],orange:["255,152,0","#ffa726"],amber:["255,179,64","#ffb340"],blue:["33,150,243","#42a5f5"],purple:["156,39,176","#ba68c8"],grey:["158,158,158","#bdbdbd"],gray:["158,158,158","#bdbdbd"],yellow:["255,193,7","#ffc107"],deep_orange:["255,87,34","#ff7043"],"deep-orange":["255,87,34","#ff7043"],teal:["0,150,136","#4db6ac"],pink:["233,30,99","#f06292"]};
const jgColor=n=>JG_COLORS[n]||JG_COLORS.grey;
const jgEsc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const JG_BASE=`:host{display:block;width:100%;min-width:0;box-sizing:border-box}
 ha-card{background:var(--ha-card-background,var(--card-background-color,#1b1c1e));border-radius:18px;box-shadow:var(--ha-card-box-shadow,none);color:var(--primary-text-color,#f5f5f5);height:100%;box-sizing:border-box;overflow:hidden}
 .muted{color:var(--secondary-text-color,#a8adb3)}`;
function jgNavigate(p){history.pushState(null,"",p);window.dispatchEvent(new CustomEvent("location-changed",{detail:{replace:false}}));}
function jgMoreInfo(el,id){el.dispatchEvent(new CustomEvent("hass-more-info",{detail:{entityId:id},bubbles:true,composed:true}));}
function jgAction(el,hass,action,entityId){
 if(!action||action.action==="none")return;const a=action.action;
 if(a==="navigate"&&action.navigation_path)jgNavigate(action.navigation_path);
 else if(a==="url"&&action.url_path)window.open(action.url_path,"_blank");
 else if(a==="more-info")jgMoreInfo(el,action.entity||entityId);
 else if(a==="toggle"&&entityId)hass?.callService("homeassistant","toggle",{entity_id:entityId});
 else if((a==="call-service"||a==="perform-action")&&(action.service||action.perform_action)){
  const[d,s]=(action.service||action.perform_action).split(".");
  hass?.callService(d,s,action.data||action.service_data||{},action.target);}
}
const JG_ICON_ALIASES={"mdi:fire-clock":"mdi:clock-outline"};
const jgIcon=icon=>JG_ICON_ALIASES[icon]||icon||"mdi:information-outline";
// Firma di render: le card si ricostruiscono solo se cambia cio' che
// mostrano davvero. Senza, ogni aggiornamento hass (anche di entita'
// estranee) sostituisce il DOM e il browser perde l'ancora di scroll.
const jgSig=v=>{try{return JSON.stringify(v);}catch(e){return String(v);}};
function jgEntitySig(hass,id){
 const s=id?hass?.states[id]:undefined;
 return s?[s.state,s.attributes,s.last_changed]:null;
}
function jgEntitiesSig(hass,ids){
 return [...new Set((ids||[]).filter(Boolean))].map(id=>[id,jgEntitySig(hass,id)]);
}
// Risoluzione stile accenti condivisa (stessa logica in
// habix-home-cards.js): accent_style esplicito vince
// ("habix"/"colorata"=B, "neutra"=A, "originale"/"classic"=originale);
// "auto" legge --habix-accent-style del tema sull'host (vale anche il
// tema solo-vista), fallback nome tema hass.themes.theme; senza tema
// Habix resta il classico invariato.
function jgAccentStyle(host,config,hass){
 const explicit=String(config?.accent_style??"").trim().toLowerCase();
 if(explicit==="habix"||explicit==="colorata")return"colorata";
 if(explicit==="neutra")return"neutra";
 if(explicit==="originale"||explicit==="original")return"originale";
 if(explicit==="classic")return"classic";
 if(explicit&&explicit!=="auto")return"classic";
 try{
  if(host&&typeof getComputedStyle==="function"){
   const fromTheme=String(getComputedStyle(host)
    .getPropertyValue("--habix-accent-style")||"")
    .trim().toLowerCase().replace(/^["']|["']$/g,"");
   if(fromTheme==="neutra")return"neutra";
   if(fromTheme==="colorata"||fromTheme==="habix")return"colorata";
   if(fromTheme==="originale"||fromTheme==="original"||fromTheme==="classic")return"originale";
  }
 }catch(e){/* host non connesso: fallback nome tema */}
 const themeName=String(hass?.themes?.theme||"").trim().toLowerCase()
  .replace(/[_-]+/g," ").replace(/\s+/g," ");
 if(themeName==="habix neutra")return"neutra";
 if(themeName==="habix colorata")return"colorata";
 if(themeName==="habix originale"||themeName==="habix original")return"originale";
 return"classic";
}
function jgStubEntity(hass,domains,fallback){
 const ids=Object.keys(hass?.states||{});
 return ids.find(id=>domains.includes(id.split(".")[0]))||fallback;
}
function jgAgo(iso){
 if(!iso)return"";
 const min=Math.max(0,Math.round((Date.now()-new Date(iso).getTime())/60000));
 if(min<1)return"ora";if(min===1)return"1 min fa";if(min<60)return`${min} min fa`;
 const h=Math.round(min/60);return h===1?"1 h fa":`${h} h fa`;
}

// ------------------------------------------------------------------ camera
class HabixCameraCard extends HTMLElement{
 static getConfigElement(){return document.createElement("habix-camera-card-editor");}
 static getStubConfig(hass){return{entity:jgStubEntity(hass,["camera"],"camera.esempio")};}
 constructor(){super();this.attachShadow({mode:"open"});this._live=false;this._fs=null;}
 setConfig(config){if(!config.entity&&!config.snapshot_entity)throw new Error("entity richiesto");this._config=config;this._sig=null;this._render();}
 set hass(hass){this._hass=hass;this._render();}
 getCardSize(){return 4;}
 getGridOptions(){return{columns:6,min_columns:4,rows:"auto"};}

 disconnectedCallback(){this._inlineCancelWatch?.();this._closeFullscreen(true);}
 _watchLiveStream(stream,onReady,onTimeout){
  // La rotella resta finche' ha-camera-stream non espone un primo frame:
  // video con dati disponibili oppure immagine MJPEG caricata. Alcuni
  // stream non espongono ne' video ne' img nel shadow DOM: in quel caso
  // dopo 3 s si assume avviato, come gia' faceva il badge LIVE.
  const started=Date.now();let done=false;
  const finish=callback=>{
   if(done)return;done=true;clearInterval(timer);callback?.();
  };
  const timer=setInterval(()=>{
   const video=stream.shadowRoot?.querySelector("video");
   const img=stream.shadowRoot?.querySelector("img");
   if((video&&video.readyState>=2)||(img?.complete&&img.naturalWidth>0)){
    finish(onReady);
   }else if(!video&&!img&&Date.now()-started>3000){
    finish(onReady);
   }else if(Date.now()-started>20000){
    finish(onTimeout);
   }
  },250);
  stream.addEventListener("error",()=>finish(onTimeout),true);
  return()=>finish();
 }
 _fsShowControls(){
  if(!this._fs)return;
  this._fs.querySelectorAll(".jcf-ctrl").forEach(e=>e.classList.remove("jcf-hide"));
  clearTimeout(this._fsTimer);
  this._fsTimer=setTimeout(()=>this._fs?.querySelectorAll(".jcf-ctrl")
   .forEach(e=>e.classList.add("jcf-hide")),3000);
 }
 _closeFullscreen(fromHistory=false){
  const fs=this._fs;if(!fs)return;
  this._fs=null;clearTimeout(this._fsTimer);this._fsCancelWatch?.();this._fsCancelWatch=null;
  document.removeEventListener("keydown",this._fsKey,true);
  document.removeEventListener("fullscreenchange",this._fsChange);
  window.removeEventListener("popstate",this._fsPop);
  fs.remove();document.body.style.overflow=this._fsOverflow||"";
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  if(this._fsPushed&&!fromHistory)history.back();
  this._fsPushed=false;
 }
 _isTouchMobile(){
  // Telefono/tablet touch: puntatore primario grossolano e niente hover.
  // PC (anche touch con mouse) -> modale ingrandita, mai fullscreen.
  return window.matchMedia?.("(hover: none) and (pointer: coarse)")?.matches===true;
 }
 _openFullscreen(name,pic,live){
  this._closeFullscreen(true);
  const mobile=this._isTouchMobile();
  const fs=document.createElement("div");
  fs.className="habix-camera-fullscreen"+(mobile?"":" habix-camera-modal");
  fs.dataset.mode=mobile?"fullscreen":"modal";
  const time=new Date().toLocaleTimeString("it-IT",{hour:"2-digit",minute:"2-digit"});
  fs.innerHTML=`<style>
   .habix-camera-fullscreen{position:fixed;inset:0;width:100dvw;height:100dvh;background:#000;z-index:9999;
    display:grid;place-items:center;overflow:hidden;color:#fff;font-family:system-ui,sans-serif}
   .habix-camera-fullscreen .jcf-stage{position:absolute;inset:0;background:#000;overflow:hidden}
   .habix-camera-modal{background:rgba(0,0,0,.72);padding:24px;box-sizing:border-box}
   .habix-camera-modal .jcf-stage{position:relative;inset:auto;width:min(1100px,92dvw);
    max-height:86dvh;aspect-ratio:16/9;border-radius:24px;
    box-shadow:0 24px 80px rgba(0,0,0,.55)}
   .habix-camera-fullscreen img,.habix-camera-fullscreen ha-camera-stream{position:absolute;inset:0;width:100%;height:100%;
    object-fit:contain;display:block}
   .habix-camera-fullscreen .jcf-live{position:absolute;top:max(18px,env(safe-area-inset-top));left:18px;z-index:3;
    background:#c81e1e;border-radius:99px;padding:6px 14px;font-weight:800;font-size:13px;letter-spacing:.05em}
   .habix-camera-fullscreen .jcf-close{position:absolute;top:max(14px,env(safe-area-inset-top));right:14px;z-index:3;
    width:52px;height:52px;border-radius:50%;border:0;background:rgba(0,0,0,.55);color:#fff;font-size:24px;cursor:pointer}
   .habix-camera-fullscreen .jcf-name{position:absolute;left:18px;bottom:max(18px,env(safe-area-inset-bottom));z-index:3;
    font-weight:700;font-size:20px;text-shadow:0 1px 6px #000}
   .habix-camera-fullscreen .jcf-name small{display:block;font-size:13px;font-weight:500;margin-top:3px}
   .habix-camera-fullscreen .jcf-msg{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);
    z-index:4;background:rgba(0,0,0,.72);border-radius:99px;padding:10px 18px;font-weight:700}
   .habix-camera-fullscreen .jcf-loading{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);
    z-index:4;display:flex;flex-direction:column;align-items:center;gap:12px;pointer-events:none;
    background:rgba(0,0,0,.58);border-radius:24px;padding:20px 24px;font-weight:700;
    text-shadow:0 1px 6px #000;transition:opacity .25s}
   .habix-camera-fullscreen .jcf-loading.jcf-done{opacity:0}
   .habix-camera-fullscreen .jcf-spinner{width:46px;height:46px;border-radius:50%;
    border:5px solid rgba(255,255,255,.28);border-top-color:#fff;
    animation:jcf-spin .8s linear infinite}
   @keyframes jcf-spin{to{transform:rotate(360deg)}}
   @media(prefers-reduced-motion:reduce){
    .habix-camera-fullscreen .jcf-spinner{animation-duration:2s}
   }
   .habix-camera-fullscreen .jcf-ctrl{transition:opacity .3s}
   .habix-camera-fullscreen .jcf-hide{opacity:0;pointer-events:none}
  </style>
  <div class="jcf-stage" role="dialog" aria-modal="true" aria-label="${jgEsc(name)}">
   ${pic?`<img src="${jgEsc(pic)}" alt="">`:""}<ha-camera-stream></ha-camera-stream>
   <div class="jcf-loading" role="status" aria-live="polite">
    <span class="jcf-spinner" aria-hidden="true"></span><span>Caricamento live…</span>
   </div>
   <span class="jcf-live jcf-ctrl">Avvio live…</span>
   <button class="jcf-close jcf-ctrl" aria-label="Chiudi">✕</button>
   <span class="jcf-name jcf-ctrl">${jgEsc(name)}<small>${time}</small></span>
  </div>`;
  document.body.appendChild(fs);this._fs=fs;
  this._fsOverflow=document.body.style.overflow;document.body.style.overflow="hidden";
  const stream=fs.querySelector("ha-camera-stream");
  stream.hass=this._hass;stream.stateObj=live;
  const badge=fs.querySelector(".jcf-live");
  const loading=fs.querySelector(".jcf-loading");
  const hideLoading=()=>{
   if(!loading||loading.classList.contains("jcf-done"))return;
   loading.classList.add("jcf-done");
   setTimeout(()=>loading.remove(),300);
  };
  this._fsCancelWatch=this._watchLiveStream(stream,()=>{
   badge.textContent="● LIVE";hideLoading();
  },()=>{
   hideLoading();
   if(this._fs!==fs||fs.querySelector(".jcf-msg"))return;
   const msg=document.createElement("div");msg.className="jcf-msg";
   msg.textContent="Live non disponibile";fs.querySelector(".jcf-stage").appendChild(msg);
   setTimeout(()=>{if(this._fs===fs)this._closeFullscreen();},2000);
  });
  fs.querySelector(".jcf-close").addEventListener("click",e=>{
   e.stopPropagation();this._closeFullscreen();});
  fs.addEventListener("click",e=>{
   if(!mobile&&e.target===fs){this._closeFullscreen();return;}
   const hidden=fs.querySelector(".jcf-ctrl")?.classList.contains("jcf-hide");
   if(hidden)this._fsShowControls();
   else{clearTimeout(this._fsTimer);fs.querySelectorAll(".jcf-ctrl")
    .forEach(e=>e.classList.add("jcf-hide"));}
  });
  let y0=null;
  fs.addEventListener("touchstart",e=>{y0=e.touches[0].clientY;},{passive:true});
  fs.addEventListener("touchend",e=>{
   if(mobile&&y0!==null&&e.changedTouches[0].clientY-y0>80)this._closeFullscreen();y0=null;
  },{passive:true});
  this._fsKey=e=>{if(e.key==="Escape"){e.stopPropagation();this._closeFullscreen();}};
  document.addEventListener("keydown",this._fsKey,true);
  this._fsPop=()=>this._closeFullscreen(true);
  window.addEventListener("popstate",this._fsPop);
  try{history.pushState({habixCameraFullscreen:true},"",location.href);this._fsPushed=true;}
  catch(e){this._fsPushed=false;}
  this._fsNative=false;
  this._fsChange=()=>{
   if(document.fullscreenElement===fs)this._fsNative=true;
   else if(this._fsNative&&this._fs===fs)this._closeFullscreen();
  };
  document.addEventListener("fullscreenchange",this._fsChange);
  if(mobile)fs.requestFullscreen?.({navigationUI:"hide"}).catch(()=>{});
  this._fsShowControls();
 }
 _chipBattery(){
  const id=this._config.battery_entity;if(!id)return"";
  const s=this._hass?.states[id];
  // Tensione: esplicita, o sorella Blink (binary_sensor.x_battery -> sensor.x_battery_voltage)
  let voltId=this._config.battery_voltage_entity;
  if(!voltId&&id.startsWith("binary_sensor.")&&id.endsWith("_battery")){
   const cand="sensor."+id.slice("binary_sensor.".length)+"_voltage";
   if(this._hass?.states[cand])voltId=cand;
  }
  const voltState=voltId?this._hass?.states[voltId]:undefined;
  let volts=parseFloat(voltState?.state);
  if(isNaN(volts)&&s?.attributes?.unit_of_measurement==="V")volts=parseFloat(s.state);
  const voltTxt=isNaN(volts)?"":` · ${volts.toFixed(2).replace(".",",")} V`;
  // Percentuale reale (sensore % o attributo battery_level)
  let pct=parseFloat(s?.attributes?.battery_level);
  if(isNaN(pct)&&s?.attributes?.unit_of_measurement==="%")pct=parseFloat(s.state);
  if(!isNaN(pct)){
   const cls=pct<20?"bad":pct<40?"warn":"";
   const label=`${Math.round(pct)}%${pct<20?" sostituire":""}`;
   return`<span class="chip ${cls}"><ha-icon icon="mdi:battery${pct<20?"-alert":""}"></ha-icon><b>${jgEsc(label)}</b></span>`;
  }
  // Binario Blink: on = scarica, off = ok, unknown = non riportata (es. Mini a filo)
  const low=s?.state==="on"||s?.attributes?.battery_state==="low";
  const ok=s?.state==="off"||s?.attributes?.battery_state==="ok";
  if(low)return`<span class="chip bad"><ha-icon icon="mdi:battery-alert"></ha-icon><b>${jgEsc("Batteria scarica"+voltTxt)}</b></span>`;
  if(ok)return`<span class="chip"><ha-icon icon="mdi:battery"></ha-icon><b>${jgEsc("Batteria OK"+voltTxt)}</b></span>`;
  if(!isNaN(volts))return`<span class="chip"><ha-icon icon="mdi:battery"></ha-icon><b>${jgEsc("Batteria"+voltTxt)}</b></span>`;
  return`<span class="chip"><ha-icon icon="mdi:battery-unknown"></ha-icon><b>Batteria —</b></span>`;
 }
 _chipMotion(){
  const id=this._config.motion_entity;if(!id)return"";
  const s=this._hass?.states[id];const on=s?.state==="on";
  const when=s?.last_changed?` ${jgAgo(s.last_changed)}`:"";
  return`<span class="chip ${on?"warn":""}"><ha-icon icon="mdi:motion-sensor"></ha-icon>${on?"Movimento"+jgEsc(when):"Nessun movimento"}</span>`;
 }
 _chipDetection(){
  const id=this._config.detection_entity;if(!id)return"";
  const s=this._hass?.states[id];const on=s?.state==="on";
  return`<button class="chip toggle ${on?"on":""}" id="detect"><ha-icon icon="mdi:eye${on?"":"-off"}"></ha-icon>Rilevamento${on?"":" off"}</button>`;
 }
 _render(){
  if(!this._config)return;const c=this._config;
  const fsStream=this._fs?.querySelector("ha-camera-stream");
  if(fsStream&&this._hass){fsStream.hass=this._hass;
   fsStream.stateObj=this._hass.states[c.entity||c.snapshot_entity];}
  const voltId=c.battery_voltage_entity||(c.battery_entity?.startsWith("binary_sensor.")&&c.battery_entity.endsWith("_battery")
   ?"sensor."+c.battery_entity.slice("binary_sensor.".length)+"_voltage":null);
  const snapAge=c.snapshot_entity||c.entity;
  const sig=jgSig([c,this._live,jgEntitiesSig(this._hass,
   [c.entity,c.snapshot_entity,c.battery_entity,voltId,c.motion_entity,c.detection_entity]),
   jgAgo(this._hass?.states[snapAge]?.last_updated),
   jgAgo(this._hass?.states[c.motion_entity]?.last_changed)]);
  if(sig===this._sig){
   // Live attivo: aggiorna solo lo stream, senza toccare il DOM.
   const stream=this._fs?.querySelector("ha-camera-stream")||this.shadowRoot.querySelector("ha-camera-stream");
   const live=this._hass?.states[c.entity||c.snapshot_entity];
   if(stream&&live){stream.hass=this._hass;stream.stateObj=live;}
   return;
  }
  this._sig=sig;
  const liveId=c.entity||c.snapshot_entity;
  const snapId=c.snapshot_entity||c.entity;
  const snap=this._hass?.states[snapId];
  const live=this._hass?.states[liveId];
  const name=c.name||snap?.attributes.friendly_name||live?.attributes.friendly_name||snapId;
  const offline=!snap||["unavailable","unknown"].includes(snap.state);
  const pic=snap?.attributes.entity_picture;
  const when=snap?.last_updated?`Snapshot · ${jgAgo(snap.last_updated)}`:"Snapshot";
  const chips=this._chipBattery()+this._chipMotion()+this._chipDetection();
  this.shadowRoot.innerHTML=`<style>${JG_BASE}
   .cam{position:relative;aspect-ratio:16/9;cursor:pointer;background:#232527;overflow:hidden}
   .cam img,.cam ha-camera-stream{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
   .cam::after{content:"";position:absolute;inset:0;background:linear-gradient(0deg,rgba(0,0,0,.5),transparent 45%);pointer-events:none}
   .name{position:absolute;left:14px;bottom:12px;font-weight:700;font-size:16px;color:#fff;text-shadow:0 1px 6px #000;z-index:2}
   .when{position:absolute;left:14px;bottom:36px;font-size:12px;color:#f5f5f5;text-shadow:0 1px 6px #000;z-index:2}
   .play{position:absolute;right:12px;bottom:12px;width:40px;height:40px;border-radius:50%;background:rgba(0,0,0,.55);display:grid;place-items:center;color:#fff;z-index:2}
   .play ha-icon{--mdc-icon-size:22px}
   .live{position:absolute;top:12px;left:12px;display:flex;align-items:center;gap:6px;background:rgba(200,30,30,.92);color:#fff;font-size:11px;font-weight:800;letter-spacing:.06em;padding:4px 10px;border-radius:99px;z-index:3}
   .live i{width:7px;height:7px;border-radius:50%;background:#fff;animation:blink 1.2s infinite}
   @keyframes blink{50%{opacity:.25}}
   .loading{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:3;
    display:flex;flex-direction:column;align-items:center;gap:10px;pointer-events:none;
    background:rgba(0,0,0,.58);color:#fff;border-radius:20px;padding:16px 20px;
    font-size:13px;font-weight:700;text-shadow:0 1px 6px #000;transition:opacity .25s}
   .loading.done{opacity:0}
   .spinner{width:38px;height:38px;border-radius:50%;
    border:4px solid rgba(255,255,255,.28);border-top-color:#fff;
    animation:habix-camera-spin .8s linear infinite}
   @keyframes habix-camera-spin{to{transform:rotate(360deg)}}
   @media(prefers-reduced-motion:reduce){.spinner{animation-duration:2s}}
   .off-ico{position:absolute;inset:0;display:grid;place-items:center;color:#7d838a}.off-ico ha-icon{--mdc-icon-size:48px}
   .chips{display:flex;gap:8px;padding:10px 12px 12px;flex-wrap:wrap}
   .chip{display:inline-flex;align-items:center;gap:6px;background:var(--secondary-background-color,#232527);color:var(--primary-text-color,#f5f5f5);font-size:12px;padding:6px 11px;border-radius:99px;border:1px solid transparent;font:inherit}
   .chip ha-icon{--mdc-icon-size:16px}
   .chip.warn{color:#fbbf24}.chip.bad{color:#f87171}
   button.chip{cursor:pointer}button.chip.on{color:#34d399;border-color:rgba(52,211,153,.45)}
  </style><ha-card>
   <div class="cam" id="cam" title="${this._live?"Tocca per snapshot":"Tocca per live ingrandita"}">
    ${this._live&&!offline?`${pic?`<img src="${jgEsc(pic)}" alt="">`:""}<ha-camera-stream></ha-camera-stream>
      <div class="loading" role="status" aria-live="polite">
       <span class="spinner" aria-hidden="true"></span><span>Caricamento live…</span>
      </div><span class="live">Avvio live…</span>`
      :pic&&!offline?`<img src="${jgEsc(pic)}" alt="">`:`<span class="off-ico"><ha-icon icon="mdi:cctv-off"></ha-icon></span>`}
    ${this._live?"":`<span class="when">${offline?"Offline":jgEsc(when)}</span>`}
    <span class="name">${jgEsc(name)}</span>
    ${this._live||offline?"":`<span class="play"><ha-icon icon="mdi:play"></ha-icon></span>`}
   </div>
   ${chips?`<div class="chips">${chips}</div>`:""}
  </ha-card>`;
  this._inlineCancelWatch?.();this._inlineCancelWatch=null;
  if(this._live&&live){
   const stream=this.shadowRoot.querySelector("ha-camera-stream");
   if(stream){
    stream.hass=this._hass;stream.stateObj=live;
    const badge=this.shadowRoot.querySelector(".live");
    const loading=this.shadowRoot.querySelector(".loading");
    const hideLoading=()=>{
     if(!loading||loading.classList.contains("done"))return;
     loading.classList.add("done");
     setTimeout(()=>loading.remove(),300);
    };
    this._inlineCancelWatch=this._watchLiveStream(stream,()=>{
     if(badge)badge.innerHTML="<i></i>LIVE";hideLoading();
    },()=>{
     if(badge)badge.textContent="Live non disponibile";hideLoading();
    });
   }
  }
  this.shadowRoot.querySelector("#cam")?.addEventListener("click",()=>{
   if(c.tap_action){jgAction(this,this._hass,c.tap_action,liveId);return;}
   if(offline)return;
   if(c.fullscreen!==false){this._openFullscreen(name,pic,live);return;}
   this._live=!this._live;this._render();
  });
  this.shadowRoot.querySelector("#detect")?.addEventListener("click",e=>{
   e.stopPropagation();
   this._hass?.callService("homeassistant","toggle",{entity_id:c.detection_entity});
  });
 }
}

// ------------------------------------------------------------------ preset
const JG_PRESET_ICONS={auto:"mdi:clock-outline",eco:"mdi:leaf",holiday:"mdi:airplane",vacanza:"mdi:airplane",
 manual:"mdi:hand-back-right-outline",manuale:"mdi:hand-back-right-outline",party:"mdi:rocket-launch",boost:"mdi:rocket-launch",
 cleaning:"mdi:broom",pulizia:"mdi:broom",off:"mdi:power",forced_off:"mdi:octagon",forced:"mdi:octagon",forzato:"mdi:octagon",
 none:"mdi:minus",nessuno:"mdi:minus",sleep:"mdi:weather-night",notte:"mdi:weather-night",comfort:"mdi:sofa-outline",
 away:"mdi:home-export-outline",home:"mdi:home-outline"};
const JG_PRESET_LABELS={auto:"Auto",eco:"Eco",holiday:"Vacanza",manual:"Manuale",party:"Boost",cleaning:"Pulizia",
 off:"Off",forced_off:"Forzato",none:"Nessuno",sleep:"Notte",comfort:"Comfort",away:"Fuori",home:"Casa"};
class HabixPresetChips extends HTMLElement{
 static getConfigElement(){return document.createElement("habix-preset-chips-editor");}
 static getStubConfig(hass){return{entity:jgStubEntity(hass,["select","input_select","climate"],"select.esempio")};}
 constructor(){super();this.attachShadow({mode:"open"});}
 setConfig(config){if(!config.entity)throw new Error("entity richiesto");this._config=config;this._sig=null;this._render();}
 set hass(hass){this._hass=hass;this._render();}
 getCardSize(){return 3;}
 getGridOptions(){return{columns:6,min_columns:4,rows:"auto"};}
 _options(s){
  const c=this._config;
  if(Array.isArray(c.options)&&c.options.length)
   return c.options.map(o=>typeof o==="string"?{value:o}:o);
  const raw=s?.attributes.options||s?.attributes.preset_modes||[];
  return raw.map(v=>({value:v}));
 }
 _current(s){
  if(!s)return"";
  return this._config.entity.startsWith("climate.")?(s.attributes.preset_mode??"none"):s.state;
 }
 _pick(value){
  const id=this._config.entity;
  if(id.startsWith("climate."))
   this._hass?.callService("climate","set_preset_mode",{entity_id:id,preset_mode:value});
  else if(id.startsWith("input_select."))
   this._hass?.callService("input_select","select_option",{entity_id:id,option:value});
  else
   this._hass?.callService("select","select_option",{entity_id:id,option:value});
 }
 _render(){
  if(!this._config)return;const c=this._config;
  const sig=jgSig([c,jgEntitySig(this._hass,c.entity)]);
  if(sig===this._sig)return;this._sig=sig;
  const s=this._hass?.states[c.entity];
  const name=c.name||s?.attributes.friendly_name||c.entity;
  const sub=c.subtitle||"";
  const [rgb,fg]=jgColor(c.color||"orange");
  const current=String(this._current(s)??"").toLowerCase();
  const opts=this._options(s);
  this.shadowRoot.innerHTML=`<style>${JG_BASE}
   .wrap{padding:14px}
   .head{display:flex;align-items:center;gap:12px;margin-bottom:12px}
   .ico{width:42px;height:42px;border-radius:50%;background:rgba(${rgb},.16);color:${fg};display:grid;place-items:center;flex:none}
   .ico ha-icon{--mdc-icon-size:22px}
   .head b{display:block;font-size:16px}.head span{color:var(--secondary-text-color,#a8adb3);font-size:13px}
   .presets{display:grid;grid-template-columns:repeat(${c.columns||4},1fr);gap:8px}
   .preset{background:var(--secondary-background-color,#232527);border:1.5px solid transparent;border-radius:16px;
    padding:12px 4px 10px;text-align:center;cursor:pointer;color:var(--primary-text-color,#f5f5f5);font:inherit;min-width:0}
   .preset ha-icon{--mdc-icon-size:22px;display:block;margin:0 auto 5px;opacity:.75}
   .preset .pl{font-size:12px;font-weight:600;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
   .preset.active{background:rgba(${rgb},.14);border-color:${fg};color:${fg}}
   .preset.active ha-icon{opacity:1}
   .preset.danger.active{background:rgba(248,113,113,.12);border-color:#f87171;color:#f87171}
   .empty{color:var(--secondary-text-color,#a8adb3);font-size:13px}
   .divider{height:1px;background:var(--divider-color,rgba(255,255,255,.09));margin:14px 0 2px}
  </style><ha-card><div class="wrap">
   ${c.hide_header?"":`<div class="head"><span class="ico"><ha-icon icon="${jgEsc(c.icon||"mdi:fire")}"></ha-icon></span>
    <div><b>${jgEsc(name)}</b>${sub?`<span>${jgEsc(sub)}</span>`:""}</div></div>`}
   ${opts.length?`<div class="presets">${opts.map(o=>{
     const key=String(o.value).toLowerCase();
     const danger=o.danger||["off","forced_off","forced"].includes(key);
     const label=o.label||JG_PRESET_LABELS[key]||o.value;
     const icon=o.icon||JG_PRESET_ICONS[key]||"mdi:tune-variant";
     return`<button class="preset ${danger?"danger":""} ${key===current?"active":""}" data-value="${jgEsc(o.value)}">
       <ha-icon icon="${jgEsc(icon)}"></ha-icon><span class="pl">${jgEsc(label)}</span></button>`;
    }).join("")}</div>`:`<div class="empty">Nessun preset disponibile</div>`}
   ${c.divider?`<div class="divider"></div>`:""}
  </div></ha-card>`;
  this.shadowRoot.querySelectorAll(".preset").forEach(el=>
   el.addEventListener("click",()=>this._pick(el.dataset.value)));
 }
}

// ------------------------------------------------------------------ status
const JG_STATE_IT={on:"Acceso",off:"Spento",open:"Aperto",closed:"Chiuso",locked:"Bloccato",unlocked:"Sbloccato",
 armed_away:"Armato",armed_home:"Armato in casa",armed_night:"Armato notte",disarmed:"Disarmato",triggered:"Allarme",
 home:"Casa",not_home:"Fuori casa",unavailable:"Non disponibile",unknown:"Sconosciuto",
 heat:"Riscaldamento",cool:"Raffrescamento",idle:"In attesa",playing:"In riproduzione",paused:"In pausa"};
function jgDefaultTone(state){
 if(["on","open","unlocked","triggered","all_active","mixed"].includes(state))return"warn";
 if(["off","closed","locked","disarmed","all_inactive"].includes(state))return"ok";
 if(["unavailable","unknown"].includes(state))return"alarm";
 return"neutral";
}
const JG_TONES={ok:["52,211,153","#34d399"],alarm:["248,113,113","#f87171"],warn:["251,191,36","#fbbf24"],
 neutral:["125,131,138","#a8adb3"],purple:["191,90,242","#d8a7f5"],blue:["111,168,187","#6fa8bb"],
 orange:["255,122,26","#ffa25e"],green:["52,211,153","#34d399"],red:["248,113,113","#f87171"],grey:["125,131,138","#a8adb3"]};
function jgToneColor(tone,color){
 if(color)return jgColor(color);
 return JG_TONES[tone]||JG_TONES.neutral;
}
function jgFormatValue(raw,config={},stateObj){
 if(raw===undefined||raw===null||raw===""||raw==="unknown"||raw==="unavailable")return"—";
 const n=Number(raw);
 if(!Number.isFinite(n))return JG_STATE_IT[raw]||String(raw);
 const decimals=config.decimals!==undefined?Number(config.decimals):
  (Number.isInteger(n)?0:1);
 return n.toLocaleString("it-IT",{minimumFractionDigits:decimals,maximumFractionDigits:decimals});
}
function jgExpandText(text,stateObj,config={}){
 if(text===undefined||text===null)return"";
 return String(text).replace(/\{([^}]+)\}/g,(_,key)=>{
  key=key.trim();
  if(key==="state")return JG_STATE_IT[stateObj?.state]||stateObj?.state||"—";
  if(key==="value")return jgFormatValue(stateObj?.state,config,stateObj);
  if(key==="unit")return config.unit||stateObj?.attributes?.unit_of_measurement||"";
  if(key==="name")return config.name||stateObj?.attributes?.friendly_name||"";
  if(key==="last_changed_time"){
   const changed=stateObj?.last_changed||stateObj?.last_updated;
   if(!changed)return"—";
   return new Date(changed).toLocaleTimeString("it-IT",{hour:"2-digit",minute:"2-digit"});
  }
  if(key==="last_changed"){
   const changed=stateObj?.last_changed||stateObj?.last_updated;
   return changed?jgAgo(changed):"—";
  }
  if(key.startsWith("attribute:")){
   const v=stateObj?.attributes?.[key.slice(10)];
   if(Array.isArray(v))return v.join(config.join||", ");
   return v===undefined||v===null?"":String(v);
  }
  return "";
 }).replace(/\s+/g," ").trim();
}
function jgAggregateState(hass,entities){
 const states=(entities||[]).map(id=>hass?.states[id]?.state).filter(Boolean);
 if(!states.length)return"unknown";
 const inactive=new Set(["off","closed","locked","disarmed","idle","not_home"]);
 const active=states.filter(st=>!inactive.has(st)&&!["unavailable","unknown"].includes(st)).length;
 if(active===states.length)return"all_active";
 if(active===0)return"all_inactive";
 return"mixed";
}
class HabixStatusCard extends HTMLElement{
 static getConfigElement(){return document.createElement("habix-status-card-editor");}
 static getStubConfig(hass){return{entity:jgStubEntity(hass,["sensor","binary_sensor"],"sensor.esempio"),name:"Stato"};}
 constructor(){super();this.attachShadow({mode:"open"});}
 setConfig(config){
  if(!config.entity&&!config.entities&&!config.name)throw new Error("entity, entities o name richiesto");
  this._config=config;this._sig=null;this._render();
 }
 set hass(hass){this._hass=hass;this._render();}
 getCardSize(){return this._config?.layout==="vertical"?2:1;}
 getGridOptions(){return{columns:6,min_columns:4,rows:"auto"};}
 _render(){
  if(!this._config)return;const c=this._config;
  const rel=JSON.stringify(c).includes("{last_changed}");
  const sig=jgSig([c,jgEntitiesSig(this._hass,[c.entity,...(c.entities||[])]),
   rel?Math.floor(Date.now()/60000):null]);
  if(sig===this._sig)return;this._sig=sig;
  const s=c.entity?this._hass?.states[c.entity]:undefined;
  const state=Array.isArray(c.entities)?jgAggregateState(this._hass,c.entities):(s?.state??"");
  const over=(c.state_map&&c.state_map[state])||{};
  const name=jgExpandText(over.name||over.title||c.name||s?.attributes.friendly_name||c.entity||"",s,c);
  const label=jgExpandText(over.label||c.label||JG_STATE_IT[state]||state||"—",s,c);
  let subtitle=over.subtitle||c.subtitle||"";
  if(!subtitle&&c.subtitle_attribute){
   const v=s?.attributes?.[c.subtitle_attribute];
   subtitle=Array.isArray(v)?v.join(c.join||", "):(v??"");
   if(subtitle&&c.subtitle_prefix)subtitle=c.subtitle_prefix+subtitle;
   if(subtitle&&c.subtitle_suffix)subtitle+=c.subtitle_suffix;
  }
  if(!subtitle&&s?.attributes.allarmi_descrizione)
   subtitle=[].concat(s.attributes.allarmi_descrizione).join(", ");
  subtitle=jgExpandText(subtitle,s,c);
  const icon=jgIcon(over.icon||c.icon||s?.attributes.icon);
  const tone=over.tone||c.tone||jgDefaultTone(state);
  const[rgb,fg]=jgToneColor(tone,over.color||over.icon_color||c.color||c.icon_color);
  const vertical=c.layout==="vertical";
  const showValue=c.display==="value"||c.value===true;
  const unit=c.unit||s?.attributes?.unit_of_measurement||"";
  const value=jgFormatValue(s?.state,c,s);
  const hidePill=c.hide_pill||showValue;
  this.shadowRoot.innerHTML=`<style>${JG_BASE}
   :host{container-type:inline-size}
   ha-card{cursor:pointer;${vertical?"border-radius:20px;":""}${tone==="alarm"?`border:1px solid rgba(${rgb},.45)`:""}}
   .status{display:flex;align-items:center;gap:14px;padding:16px;box-sizing:border-box;max-width:100%;min-width:0;height:100%}
   .status.vertical{flex-direction:column;justify-content:center;text-align:center;gap:9px;padding:20px 14px}
   .ico{width:46px;height:46px;border-radius:50%;background:rgba(${rgb},.16);color:${fg};display:grid;place-items:center;flex:none}
   .vertical .ico{width:56px;height:56px}.vertical .ico ha-icon{--mdc-icon-size:29px}
   .ico ha-icon{--mdc-icon-size:24px}
   .t{flex:1;min-width:0}.vertical .t{flex:none}
   .t b{display:block;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
   .vertical .t b{white-space:normal}
   .t span{color:var(--secondary-text-color,#a8adb3);font-size:13px;line-height:1.35;display:block;white-space:normal;overflow-wrap:anywhere;word-break:break-word}
   .value{font-size:27px;font-weight:800;line-height:1.1;color:var(--primary-text-color,#f5f5f5)}
   .value small{font-size:13px;color:var(--secondary-text-color,#a8adb3);font-weight:600;margin-left:3px}
   .pill{font-size:11px;font-weight:800;letter-spacing:.05em;padding:5px 11px;border-radius:99px;flex:none;
    background:rgba(${rgb},.16);color:${fg};text-transform:uppercase}
   @container(max-width:320px){
    .status:not(.vertical){gap:10px;padding:12px;flex-wrap:wrap;row-gap:8px}
    .status:not(.vertical) .ico{width:38px;height:38px}.status:not(.vertical) .ico ha-icon{--mdc-icon-size:20px}
    .status:not(.vertical) .t{flex:1 1 calc(100% - 48px)}
    .status:not(.vertical) .t b{font-size:15px;white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:anywhere}
    .pill{font-size:10px;padding:4px 8px;margin-left:48px}
   }
   @container(max-width:240px){
    .status:not(.vertical){gap:8px;padding:11px;row-gap:7px}
    .status:not(.vertical) .ico{width:36px;height:36px}
    .status:not(.vertical) .ico ha-icon{--mdc-icon-size:19px}
    .status:not(.vertical) .t{flex-basis:calc(100% - 44px)}
    .status:not(.vertical) .t b{font-size:14px;line-height:1.2}
    .status:not(.vertical) .t span{font-size:12px;line-height:1.3}
    .status:not(.vertical) .value{font-size:24px}
    .status:not(.vertical) .pill{margin-left:44px}
   }
  </style><ha-card><div class="status ${vertical?"vertical":""}">
   <span class="ico"><ha-icon icon="${jgEsc(icon)}"></ha-icon></span>
   <div class="t">
    ${showValue?`<div class="value">${jgEsc(value)}${unit?`<small>${jgEsc(unit)}</small>`:""}</div><span>${jgEsc(name)}</span>`
      :`<b>${jgEsc(name)}</b>${subtitle?`<span>${jgEsc(subtitle)}</span>`:""}`}
   </div>
   ${hidePill?"":`<span class="pill">${jgEsc(label)}</span>`}
  </div></ha-card>`;
  this.shadowRoot.querySelector("ha-card").addEventListener("click",()=>
   jgAction(this,this._hass,c.tap_action||{action:"more-info"},c.entity));
 }
}

// ------------------------------------------------------------------ chips
// Chip parlanti: icona, nome e stato/valore; state_map per etichetta completa.
// Config: {alignment:center|start|end, chips:[{entity,name,icon,color,
//  state_map:{on:{label,icon,color}}, tap_action, decimals, unit}]}
class HabixChipsCard extends HTMLElement{
 static getConfigElement(){return document.createElement("habix-chips-card-editor");}
 static getStubConfig(hass){return{alignment:"start",chips:[
  {entity:jgStubEntity(hass,["sensor","binary_sensor"],"sensor.esempio"),name:"Stato"}]};}
 constructor(){super();this.attachShadow({mode:"open"});}
 setConfig(config){
  if(!Array.isArray(config.chips)||!config.chips.length)throw new Error("chips richiesto");
  this._config=config;this._sig=null;this._render();
 }
 set hass(hass){this._hass=hass;this._render();}
 getCardSize(){return 1;}
 getGridOptions(){return{columns:6,min_columns:4,rows:"auto"};}
 _chip(chip,i){
  const s=chip.entity?this._hass?.states[chip.entity]:undefined;
  const state=s?.state??"";
  const over=(chip.state_map&&chip.state_map[state])||{};
  const name=jgExpandText(over.name||chip.name||s?.attributes?.friendly_name||chip.entity||"",s,chip);
  const icon=jgIcon(over.icon||chip.icon||s?.attributes?.icon);
  const tone=over.tone||chip.tone||jgDefaultTone(state);
  const[rgb,fg]=jgToneColor(tone,over.color||over.icon_color||chip.color||chip.icon_color);
  let main="",detail="";
  if(over.label||chip.label){
   main=jgExpandText(over.label||chip.label,s,chip);
  }else{
   main=name;
   if(chip.show_state!==false){
    const unit=chip.unit||s?.attributes?.unit_of_measurement||"";
    const numeric=Number.isFinite(Number(state))&&state!=="";
    detail=numeric?jgFormatValue(state,chip,s)+(unit?" "+unit:"")
      :(JG_STATE_IT[state]||state||"—");
    detail=jgExpandText(detail,s,chip);
   }
  }
  return`<button class="chip" data-i="${i}" style="--chip-rgb:${rgb};--chip-fg:${fg}">
   <ha-icon icon="${jgEsc(icon)}"></ha-icon><span>${jgEsc(main)}</span>
   ${detail?`<small>${jgEsc(detail)}</small>`:""}</button>`;
 }
 _render(){
  if(!this._config)return;const c=this._config;
  const rel=JSON.stringify(c).includes("{last_changed}");
  const sig=jgSig([c,jgEntitiesSig(this._hass,c.chips.map(ch=>ch.entity)),
   rel?Math.floor(Date.now()/60000):null]);
  if(sig===this._sig)return;this._sig=sig;
  const align=["start","center","end"].includes(c.alignment)?c.alignment:"center";
  this.shadowRoot.innerHTML=`<style>${JG_BASE}
   ha-card{background:transparent;box-shadow:none;border:0;overflow:visible}
   .chips{display:flex;gap:8px;flex-wrap:wrap;justify-content:${align};align-items:center;padding:2px}
   .chip{display:inline-flex;align-items:center;gap:7px;max-width:100%;background:var(--ha-card-background,var(--card-background-color,#1b1c1e));
    border:1px solid var(--divider-color,rgba(255,255,255,.09));border-radius:99px;padding:8px 14px;
    color:var(--primary-text-color,#f5f5f5);font:inherit;font-size:13.5px;font-weight:600;cursor:pointer;min-width:0}
   .chip ha-icon{--mdc-icon-size:17px;color:var(--chip-fg);flex:none}
   .chip span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
   .chip small{color:var(--secondary-text-color,#a8adb3);font-weight:500;white-space:nowrap}
   .chip:active{transform:scale(.98)}
  </style><ha-card><div class="chips">${c.chips.map((chip,i)=>this._chip(chip,i)).join("")}</div></ha-card>`;
  this.shadowRoot.querySelectorAll(".chip").forEach(el=>el.addEventListener("click",()=>{
   const chip=c.chips[Number(el.dataset.i)];
   jgAction(this,this._hass,chip.tap_action||{action:"more-info"},chip.entity);
  }));
 }
}

// ------------------------------------------------------------------ tabs
// Tab a pillola segmentata: attivo pieno, conteggio, ricordata per dispositivo.
// Config: {id, tabs:[{label, icon, badge, card:{...}}]} oppure cards:[...] per tab.
class HabixTabsCard extends HTMLElement{
 static getConfigElement(){return document.createElement("habix-tabs-card-editor");}
 static getStubConfig(){return{id:"tabs-esempio",tabs:[
  {label:"Prima",card:{type:"markdown",content:"**Prima tab**"}},
  {label:"Seconda",card:{type:"markdown",content:"**Seconda tab**"}}]};}
 constructor(){super();this.attachShadow({mode:"open"});this._built={};}
 setConfig(config){
  if(!Array.isArray(config.tabs)||!config.tabs.length)throw new Error("tabs richiesto");
  this._config=config;
  this._id=config.id||config.tabs.map(t=>t.label||"").join("-");
  const savedRaw=localStorage.getItem("habix-tabs:"+this._id)??localStorage.getItem("jarvis-tabs:"+this._id);const saved=savedRaw===null?NaN:Number(savedRaw);
  this._active=Number.isInteger(saved)&&saved>=0&&saved<config.tabs.length?saved:(config.active||0);
  this._built={};
  this._renderShell();
 }
 set hass(hass){
  this._hass=hass;
  Object.values(this._built).forEach(c=>{if(c)c.hass=hass;});
 }
 getCardSize(){return 6;}
 getGridOptions(){return{columns:12,min_columns:6,rows:"auto"};}
 _badge(tab){
  if(tab.badge!==undefined&&tab.badge!==null)return String(tab.badge);
  if(Array.isArray(tab.cards))return String(tab.cards.length);
  if(Array.isArray(tab.card?.cards))return String(tab.card.cards.length);
  return "";
 }
 async _show(i){
  this._active=i;
  localStorage.setItem("habix-tabs:"+this._id,String(i));
  this.shadowRoot.querySelectorAll(".tab").forEach((el,j)=>{
   el.classList.toggle("active",j===i);
   el.setAttribute("aria-selected",j===i?"true":"false");
  });
  const body=this.shadowRoot.querySelector(".body");
  if(!body)return;
  if(!this._built[i]){
   const tab=this._config.tabs[i];
   const helpers=await window.loadCardHelpers();
   const cfg=tab.card||{type:"vertical-stack",cards:tab.cards||[]};
   this._built[i]=helpers.createCardElement(cfg);
  }
  body.innerHTML="";
  this._built[i].hass=this._hass;
  body.appendChild(this._built[i]);
 }
 _renderShell(){
  if(!this._config)return;const tabs=this._config.tabs;
  this.shadowRoot.innerHTML=`<style>${JG_BASE}
   :host{background:transparent}
   .tabs{display:grid;grid-template-columns:repeat(${tabs.length},minmax(0,1fr));max-width:100%;
    background:var(--ha-card-background,var(--card-background-color,#1b1c1e));
    border:1px solid var(--divider-color,rgba(255,255,255,.09));border-radius:999px;padding:5px;gap:4px;margin-bottom:14px}
   .tab{min-width:0;border:0;background:transparent;color:var(--secondary-text-color,#a8adb3);
    font:inherit;font-weight:700;font-size:13px;padding:11px 4px;border-radius:999px;cursor:pointer;
    display:flex;align-items:center;justify-content:center;gap:5px;transition:.2s;white-space:nowrap;overflow:hidden}
   .tab ha-icon{--mdc-icon-size:17px;flex:none}
   .tab .lbl{min-width:0;overflow:hidden;text-overflow:ellipsis}
   .tab .n{font-size:11px;background:var(--secondary-background-color,#232527);color:var(--primary-text-color,#f5f5f5);
    border-radius:999px;padding:2px 7px;font-weight:800;flex:none}
   .tab.active{background:#f5f5f5;color:#111;
    box-shadow:0 4px 14px rgba(0,0,0,.35)}
   .tab.active .n{background:#111;color:#f5f5f5}
   .tab:not(.active):hover{color:var(--primary-text-color,#f5f5f5)}
   .body{min-width:0}
   @media(max-width:640px){
    .tabs{border-radius:22px}
    .tab{font-size:11.5px;gap:4px;padding:10px 2px}
    .tab .n{font-size:10px;padding:1px 5px}
   }
  </style>
  <nav class="tabs" role="tablist">${tabs.map((t,i)=>{
   const badge=this._badge(t);
   return`<button class="tab ${i===this._active?"active":""}" role="tab" aria-selected="${i===this._active}" data-i="${i}">
    ${t.icon?`<ha-icon icon="${jgEsc(t.icon)}"></ha-icon>`:""}<span class="lbl">${jgEsc(t.label||"")}</span>${badge?`<span class="n">${jgEsc(badge)}</span>`:""}
   </button>`;
  }).join("")}</nav><div class="body"></div>`;
  this.shadowRoot.querySelectorAll(".tab").forEach(el=>
   el.addEventListener("click",()=>this._show(Number(el.dataset.i))));
  this._show(this._active);
 }
}


// ------------------------------------------------------------------ grid
// Contenitore responsive dichiarativo, sostituto di Layout Card.
// Config: {cards, columns|column_template|min_column_width, tablet_columns,
// mobile_columns, areas, tablet_areas, mobile_areas, gap, breakpoint,
// tablet_breakpoint, container_breakpoints, align_items, margin, padding,
// card_margin}. Con container_breakpoints i breakpoint misurano la larghezza
// reale della card (utile con sidebar aperta o finestra affiancata), non
// quella della finestra. Le card
// figlie possono dichiarare grid_area oppure view_layout:
// {"grid-area": nome, "grid-column": valore}.
// Spaziature di default identiche a Layout Card: contenitore con margine
// 0 4px e padding 4px 0, ogni card con margine 4px 4px 8px (o il valore
// del tema --masonry-view-card-margin), oltre all'eventuale gap; nelle
// griglie con aree nominate il margine card di default e' 0px, perche' le
// tile (stanze) portano gia' il loro margine interno. Le card
// figlie devono restare width:auto: molte card Habix dichiarano
// width:100% sull'host e, con i margini, sforerebbero a destra della
// colonna, lasciando un margine sinistro visibilmente piu grande.
function jgGridNumber(value,fallback,min=0){
 const n=Number(value);
 return Number.isFinite(n)&&n>=min?n:fallback;
}
function jgGridTemplate(value){
 if(typeof value!=="string")return"";
 const template=value.trim();
 // Solo template di colonne: niente dichiarazioni CSS libere nelle plance.
 return /^[a-zA-Z0-9\s%.,()/_-]+$/.test(template)&&!/(url|expression|var)\s*\(/i.test(template)?template:"";
}
function jgGridAreas(value){
 const rows=Array.isArray(value)?value:String(value||"").split(/\r?\n/);
 const clean=rows.map(row=>String(row).replace(/["']/g,"").trim()).filter(Boolean)
  .filter(row=>/^[a-zA-Z0-9_.\-\s]+$/.test(row));
 return clean.length?clean.map(row=>`"${row.replace(/\s+/g," ")}"`).join(" "):"";
}
function jgGridGap(value,fallback){
 if(value===undefined||value===null||value==="")return fallback;
 if(typeof value==="number"&&Number.isFinite(value)&&value>=0)return`${value}px`;
 const gap=String(value).trim();
 return /^\d+(?:\.\d+)?(?:px|rem|em|%)$/.test(gap)?gap:fallback;
}
function jgGridSpacing(value,fallback){
 if(value===undefined||value===null||value==="")return fallback;
 if(typeof value==="number"&&Number.isFinite(value)&&value>=0)return`${value}px`;
 const parts=String(value).trim().split(/\s+/);
 const valid=parts.length>=1&&parts.length<=4&&parts.every(part=>
  part==="0"||/^\d+(?:\.\d+)?(?:px|rem|em|%)$/.test(part));
 return valid?parts.join(" "):fallback;
}
class HabixGridCard extends HTMLElement{
 static getConfigElement(){return document.createElement("habix-grid-card-editor");}
 static getStubConfig(){return{columns:2,mobile_columns:1,cards:[
  {type:"markdown",content:"**Prima card**"},{type:"markdown",content:"**Seconda card**"}]};}
 constructor(){super();this.attachShadow({mode:"open"});this._cards=[];this._buildToken=0;}
 setConfig(config){
  if(!Array.isArray(config.cards))throw new Error("cards richiesto");
  this._config=config;
  this._renderShell();
  this._setupMediaQueries();
  this._buildCards();
 }
 set hass(hass){
  this._hass=hass;
  this._cards.forEach(card=>{card.hass=hass;});
 }
 getCardSize(){
  const columns=Math.max(1,Math.round(jgGridNumber(this._config?.columns,1,1)));
  return Math.max(1,Math.ceil((this._config?.cards?.length||1)/columns)*3);
 }
 getGridOptions(){return{columns:12,min_columns:4,rows:"auto"};}
 _mode(){
  if(this._config.container_breakpoints&&this._containerWidth>0){
   const breakpoint=jgGridNumber(this._config.breakpoint,800,1);
   const tabletBreakpoint=jgGridNumber(this._config.tablet_breakpoint,1500,breakpoint+1);
   if(this._containerWidth<=breakpoint)return"mobile";
   if(this._containerWidth<=tabletBreakpoint&&(this._config.tablet_columns||this._config.tablet_column_template||this._config.tablet_areas))return"tablet";
   return"desktop";
  }
  if(this._mobileMql?.matches)return"mobile";
  if(this._tabletMql?.matches&&(this._config.tablet_columns||this._config.tablet_column_template||this._config.tablet_areas))return"tablet";
  return"desktop";
 }
 _columnsTemplate(mode){
  const c=this._config;
  const prefix=mode==="desktop"?"":mode+"_";
  const template=jgGridTemplate(c[prefix+"column_template"]);
  if(template)return template;
  const columns=c[prefix+"columns"];
  if(columns!==undefined&&columns!==null&&columns!=="")
   return`repeat(${Math.max(1,Math.round(jgGridNumber(columns,1,1)))},minmax(0,1fr))`;
  const areas=this._areas(mode);
  if(areas){
   const firstRow=areas.match(/"([^"]+)"/)?.[1]||"";
   const count=firstRow.split(/\s+/).filter(Boolean).length;
   if(count)return`repeat(${count},minmax(0,1fr))`;
  }
  if(mode!=="desktop")return this._columnsTemplate("desktop");
  const minWidth=jgGridNumber(c.min_column_width,0,0);
  if(minWidth>0)return`repeat(auto-fill,minmax(min(${minWidth}px,100%),1fr))`;
  return"minmax(0,1fr)";
 }
 _areas(mode){
  const c=this._config;
  if(mode==="mobile")return jgGridAreas(c.mobile_areas)||jgGridAreas(c.areas);
  if(mode==="tablet")return jgGridAreas(c.tablet_areas)||jgGridAreas(c.areas);
  return jgGridAreas(c.areas);
 }
 _gap(mode){
  const c=this._config;
  const fallback=jgGridGap(c.gap,"10px");
  if(mode==="mobile")return jgGridGap(c.mobile_gap,fallback);
  if(mode==="tablet")return jgGridGap(c.tablet_gap,fallback);
  return fallback;
 }
 _applyLayout(){
  const grid=this.shadowRoot.querySelector(".grid");
  if(!grid||!this._config)return;
  const mode=this._mode();
  grid.style.gridTemplateColumns=this._columnsTemplate(mode);
  grid.style.gridTemplateAreas=this._areas(mode);
  grid.style.gap=this._gap(mode);
  // Griglia annidata in un'altra habix-grid: il margine esterno lo danno
  // gia' contenitore e card_margin della griglia madre; sommare anche il
  // margine contenitore di questa (0 4px) allargava il bordo esterno
  // rispetto alla plancia originale Layout Card (16px invece di 12px).
  const nested=["HABIX-GRID-CARD","JARVIS-GRID-CARD"].includes(this.getRootNode?.()?.host?.tagName);
  grid.style.margin=jgGridSpacing(this._config.margin,nested?"0px":"0px 4px");
  grid.style.padding=jgGridSpacing(this._config.padding,"4px 0px");
  // Griglia con aree nominate (stanze Home): le tile portano gia' il loro
  // margine interno (room card 5px), sommare anche il card_margin masonry
  // (4px 4px 8px) raddoppiava lo spazio tra le stanze (18px orizzontali,
  // 22px verticali invece di 10px). Default 0px, card_margin esplicito vince.
  const hasAreas=Boolean(this._config.areas||this._config.tablet_areas||this._config.mobile_areas);
  grid.style.setProperty("--habix-grid-card-margin",
   jgGridSpacing(this._config.card_margin,
    nested&&hasAreas?"0px":"var(--masonry-view-card-margin, 4px 4px 8px)"));
  grid.style.alignItems=["start","center","end","stretch"].includes(this._config.align_items)?this._config.align_items:"stretch";
 }
 _setupMediaQueries(){
  this._teardownMediaQueries();
  if(this._config.container_breakpoints&&typeof ResizeObserver!=="undefined"){
   this._containerWidth=this.getBoundingClientRect?.().width||0;
   this._resizeObserver=new ResizeObserver(entries=>{
    const width=entries[0]?.contentRect?.width||0;
    if(Math.abs(width-(this._containerWidth||0))<1)return;
    this._containerWidth=width;
    this._applyLayout();
   });
   this._resizeObserver.observe(this);
  }
  const breakpoint=jgGridNumber(this._config.breakpoint,800,1);
  const tabletBreakpoint=jgGridNumber(this._config.tablet_breakpoint,1500,breakpoint+1);
  this._mobileMql=window.matchMedia(`(max-width: ${breakpoint}px)`);
  this._tabletMql=window.matchMedia(`(min-width: ${breakpoint+1}px) and (max-width: ${tabletBreakpoint}px)`);
  this._mediaListener=()=>this._applyLayout();
  this._mobileMql.addEventListener("change",this._mediaListener);
  this._tabletMql.addEventListener("change",this._mediaListener);
  this._applyLayout();
 }
 _teardownMediaQueries(){
  this._resizeObserver?.disconnect();
  this._resizeObserver=null;
  if(this._mediaListener){
   this._mobileMql?.removeEventListener("change",this._mediaListener);
   this._tabletMql?.removeEventListener("change",this._mediaListener);
  }
  this._mobileMql=null;this._tabletMql=null;this._mediaListener=null;
 }
 async _buildCards(){
  const token=++this._buildToken;
  const helpers=await window.loadCardHelpers();
  if(token!==this._buildToken)return;
  const grid=this.shadowRoot.querySelector(".grid");
  if(!grid)return;
  this._cards=(this._config.cards||[]).map(cfg=>{
   const card=helpers.createCardElement(cfg);
   const area=cfg.grid_area||cfg.view_layout?.["grid-area"]||cfg.view_layout?.grid_area;
   const column=cfg.grid_column||cfg.view_layout?.["grid-column"]||cfg.view_layout?.grid_column;
   if(typeof area==="string"&&/^[a-zA-Z0-9_-]+$/.test(area))card.style.gridArea=area;
   if(typeof column==="string"&&/^[a-zA-Z0-9\s/_-]+$/.test(column))card.style.gridColumn=column;
   card.style.minWidth="0";
   card.hass=this._hass;
   return card;
  });
  grid.replaceChildren(...this._cards);
  this._applyLayout();
 }
 _renderShell(){
  this.shadowRoot.innerHTML=`<style>
   :host{display:block;width:100%;min-width:0;box-sizing:border-box;background:transparent}
   .grid{display:grid;min-width:0;box-sizing:border-box}
   .grid>*{width:auto;max-width:100%;min-width:0;margin:var(--habix-grid-card-margin,var(--masonry-view-card-margin,4px 4px 8px))}
  </style><div class="grid"></div>`;
 }
 connectedCallback(){if(this._config){this._setupMediaQueries();}}
 disconnectedCallback(){this._teardownMediaQueries();}
}

// ------------------------------------------------------------------ light
// Tile compatta: tocco = on/off. Se la luce prevede colori, pressione lunga
// apre modale con luminosita, temperatura, preset, ruota colori e rapidi.
// Senza colori resta compatta solo on/off, nessuna modale.
// Config: {entity, name?, icon?, invert_color_temp?} — invert per luci
// (es. Tuya) con scala caldo/freddo opposta: preset/slider/etichetta
// mostrano i Kelvin reali e inviano min+max-K.
const JL_PALETTE=["#ff7a00","#ff3b30","#ff6ec7","#af52de","#0a84ff","#64d2ff","#30d158","#ffd60a"];
function jlHsvHex(h,s){const c=s,x=c*(1-Math.abs((h/60)%2-1)),m=1-c;let r=0,g=0,b=0;
 if(h<60){r=c;g=x}else if(h<120){r=x;g=c}else if(h<180){g=c;b=x}else if(h<240){g=x;b=c}else if(h<300){r=x;b=c}else{r=c;b=x}
 return"#"+[r,g,b].map(n=>Math.round((n+m)*255).toString(16).padStart(2,"0")).join("");}
function jlHexHs(hex){const n=parseInt(hex.slice(1),16),r=(n>>16&255)/255,g=(n>>8&255)/255,b=(n&255)/255;
 const mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;let h=0;
 if(d){if(mx===r)h=60*(((g-b)/d)%6);else if(mx===g)h=60*((b-r)/d+2);else h=60*((r-g)/d+4);}
 return[(h+360)%360,mx?d/mx*100:0];}
function jlTempColor(k){return k<3400?"#ffb46b":k<5000?"#ffe7c4":"#dbeafe";}
class HabixLightCard extends HTMLElement{
 static getConfigElement(){return document.createElement("habix-light-card-editor");}
 static getStubConfig(hass){return{entity:jgStubEntity(hass,["light"],"light.esempio")};}
 constructor(){super();this.attachShadow({mode:"open"});this._modalOpen=false;this._interacting=false;this._sendTimer=null;}
 setConfig(config){if(!config.entity)throw new Error("entity richiesto");this._config=config;this._build();this._sync();}
 set hass(hass){this._hass=hass;if(!this._interacting)this._sync();}
 getCardSize(){return 2;}
 getGridOptions(){return{columns:6,min_columns:4,rows:"auto"};}
 _state(){return this._hass?.states[this._config.entity];}
 _modes(){return this._state()?.attributes?.supported_color_modes||[];}
 _isColor(){return this._modes().some(m=>["hs","rgb","rgbw","rgbww","xy"].includes(m));}
 _hasTemp(){return this._modes().includes("color_temp");}
 _temp(k){const a=this._state()?.attributes||{},lo=a.min_color_temp_kelvin||2700,hi=a.max_color_temp_kelvin||6500;return this._config.invert_color_temp?lo+hi-k:k;}
 _pct(){const b=this._state()?.attributes?.brightness;return b==null?100:Math.max(1,Math.round(b/255*100));}
 _color(){
  const a=this._state()?.attributes||{};
  if(this._state()?.state!=="on")return"#232527";
  if(a.color_mode==="color_temp"&&a.color_temp_kelvin)return jlTempColor(this._temp(a.color_temp_kelvin));
  if(Array.isArray(a.rgb_color))return"#"+a.rgb_color.map(n=>Math.round(n).toString(16).padStart(2,"0")).join("");
  if(Array.isArray(a.hs_color))return jlHsvHex(a.hs_color[0],a.hs_color[1]/100);
  return"#ffb46b";
 }
 _label(){
  const s=this._state();if(!s||["unavailable","unknown"].includes(s.state))return"Non disponibile";
  if(s.state!=="on")return"Spenta";
  const a=s.attributes||{},pct=this._pct();
  if(a.color_mode==="color_temp"&&a.color_temp_kelvin){
   const k=Math.round(this._temp(a.color_temp_kelvin));
   const n=k<=3000?"Calda":k<=4500?"Neutra":"Fredda";
   return`Accesa · ${n} ${k}K · ${pct}%`;
  }
  if(Array.isArray(a.hs_color)){
   const[h,sat]=a.hs_color;
   if(Math.abs(h-30)<12&&sat>85&&pct<=10)return`Accesa · Arancione notte · ${pct}%`;
   return`Accesa · Colore · ${pct}%`;
  }
  return this._isColor()?`Accesa · ${pct}%`:"Accesa";
 }
 _call(data){this._hass?.callService("light","turn_on",{entity_id:this._config.entity,...data});}
 _callSoon(data){clearTimeout(this._sendTimer);this._sendTimer=setTimeout(()=>this._call(data),140);}
 _toggle(){const d=this._config.entity.split(".")[0];this._hass?.callService(d==="switch"?"switch":"light","toggle",{entity_id:this._config.entity});}
 _build(){
  const c=this._config;
  this.shadowRoot.innerHTML=`<style>${JG_BASE}
   .tile{width:100%;text-align:left;font:inherit;cursor:pointer;padding:14px;border:1px solid var(--divider-color,rgba(255,255,255,.09));transition:.2s;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none;touch-action:manipulation}
   .tile:active{transform:scale(.985)}.tile.pressing{outline:3px solid #fbbf24;outline-offset:2px;transform:scale(.98)}
   .top{display:flex;align-items:flex-start;gap:10px}
   .bulb{width:46px;height:46px;border-radius:50%;display:grid;place-items:center;background:#232527;transition:.3s;flex:none;color:#fff}
   .bulb ha-icon{--mdc-icon-size:24px}
   .name{font-size:15px;font-weight:700;line-height:1.25;display:block;overflow-wrap:anywhere}
   .state{color:var(--secondary-text-color,#a8adb3);font-size:12px;display:block;margin-top:3px;line-height:1.35}
   .toggle{margin-left:auto;width:46px;height:27px;border-radius:99px;background:#3a3d40;position:relative;flex:none}
   .toggle i{position:absolute;top:3px;left:3px;width:21px;height:21px;border-radius:50%;background:#fff;transition:.25s}
   .toggle.on{background:#fbbf24}.toggle.on i{left:22px}
   .bar{height:8px;border-radius:99px;background:var(--secondary-background-color,#232527);margin-top:16px;overflow:hidden}
   .bar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#fbbf24,#ffd9a0);transition:.25s}
   .foot{display:flex;justify-content:space-between;gap:8px;color:var(--secondary-text-color,#7d838a);font-size:11px;margin-top:8px}
   .foot b{color:var(--primary-text-color,#f5f5f5);font-size:11px;text-align:right}
   .backdrop{position:fixed;inset:0;background:rgba(0,0,0,.62);backdrop-filter:blur(3px);display:none;align-items:flex-end;justify-content:center;z-index:999;padding:0}
   .backdrop.open{display:flex}
   .modal{background:var(--ha-card-background,var(--card-background-color,#1b1c1e));color:var(--primary-text-color,#f5f5f5);border:1px solid var(--divider-color,rgba(255,255,255,.09));border-radius:28px 28px 0 0;width:min(520px,100%);max-height:92vh;overflow:auto;padding:18px 18px 24px;animation:jlup .25s ease;box-sizing:border-box}
   @media(min-width:640px){.backdrop{align-items:center;padding:20px}.modal{border-radius:28px}}
   @keyframes jlup{from{transform:translateY(28px);opacity:.4}to{transform:none;opacity:1}}
   .grab{width:42px;height:5px;border-radius:99px;background:#3a3d40;margin:0 auto 14px}@media(min-width:640px){.grab{display:none}}
   .head{display:flex;align-items:center;gap:12px}.head .bulb{width:56px;height:56px}.head .bulb ha-icon{--mdc-icon-size:29px}
   .head .name{font-size:18px}.head .state{font-size:13px}
   .close{margin-left:auto;width:38px;height:38px;border-radius:50%;border:0;background:var(--secondary-background-color,#232527);color:var(--primary-text-color,#f5f5f5);font-size:20px;cursor:pointer;flex:none}
   .rowlabel{display:flex;justify-content:space-between;color:var(--secondary-text-color,#a8adb3);font-size:13px;margin:18px 2px 8px}
   .rowlabel b{color:var(--primary-text-color,#f5f5f5)}
   input[type=range]{width:100%;height:34px;-webkit-appearance:none;appearance:none;background:transparent;cursor:pointer}
   input[type=range]::-webkit-slider-runnable-track{height:12px;border-radius:99px;background:var(--track,#232527)}
   input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:26px;height:26px;margin-top:-7px;border-radius:50%;background:#fff;border:2px solid rgba(0,0,0,.25);box-shadow:0 2px 8px rgba(0,0,0,.5)}
   input[type=range]::-moz-range-track{height:12px;border-radius:99px;background:var(--track,#232527)}
   input[type=range]::-moz-range-thumb{width:24px;height:24px;border-radius:50%;background:#fff;border:2px solid rgba(0,0,0,.25)}
   .bright{--track:linear-gradient(90deg,#3a2a18,#fbbf24,#fff3d6)}.temp{--track:linear-gradient(90deg,#ff9a3c,#ffd9a0,#fff,#cfe4ff)}
   .presets{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
   .preset{border:1px solid var(--divider-color,rgba(255,255,255,.09));background:var(--secondary-background-color,#232527);color:var(--primary-text-color,#f5f5f5);border-radius:16px;padding:10px 4px;text-align:center;cursor:pointer;font-size:12px;font:inherit}
   .preset i{display:block;width:30px;height:30px;border-radius:50%;margin:0 auto 6px;border:2px solid rgba(255,255,255,.15)}
   .preset.sel{border-color:#fbbf24;background:rgba(251,191,36,.12)}
   .wheelwrap{display:flex;justify-content:center;padding:6px 0 2px}
   .wheel{position:relative;width:min(240px,70vw);aspect-ratio:1;border-radius:50%;cursor:pointer;touch-action:none;background:radial-gradient(circle,#fff 0%,rgba(255,255,255,0) 68%),conic-gradient(#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00);box-shadow:inset 0 0 0 1px rgba(255,255,255,.15),0 8px 24px rgba(0,0,0,.35)}
   .marker{position:absolute;width:28px;height:28px;border:3px solid #fff;border-radius:50%;transform:translate(-50%,-50%);box-shadow:0 2px 8px rgba(0,0,0,.55);pointer-events:none;background:#ff7a00;left:50%;top:50%}
   .colors{display:flex;gap:10px;flex-wrap:wrap}
   .sw{width:38px;height:38px;border-radius:50%;border:2px solid rgba(255,255,255,.18);cursor:pointer;padding:0}
   .bigoff{width:100%;margin-top:20px;border:0;border-radius:14px;padding:14px;background:var(--secondary-background-color,#232527);color:var(--primary-text-color,#f5f5f5);font-size:15px;cursor:pointer;font:inherit}
   .bigoff.on{background:#fbbf24;color:#111;font-weight:700}
   .modal.off .dim{opacity:.45}
  </style>
  <ha-card class="tile" id="tile" role="button" tabindex="0" ${c.modal_only?'style="display:none"':""}>
   <span class="top"><span class="bulb" id="tbulb"><ha-icon icon="${jgEsc(c.icon||"mdi:lightbulb")}"></ha-icon></span>
   <span style="min-width:0"><span class="name" id="tname"></span><span class="state" id="tstate"></span></span>
   <span class="toggle" id="ttoggle" aria-hidden="true"><i></i></span></span>
   <span class="bar" id="tbarwrap" style="display:none"><i id="tbar"></i></span>
   <span class="foot" id="tfoot"></span>
  </ha-card>
  <div class="backdrop" id="backdrop">
   <div class="modal" id="modal" role="dialog" aria-modal="true">
    <div class="grab"></div>
    <div class="head"><div class="bulb" id="mbulb"><ha-icon icon="${jgEsc(c.icon||"mdi:lightbulb")}"></ha-icon></div>
    <div style="min-width:0"><span class="name" id="mname"></span><span class="state" id="mstate"></span></div>
    <button class="close" id="close" aria-label="Chiudi">✕</button></div>
    <div class="dim">
     <div class="rowlabel"><span>Luminosità</span><b id="bval"></b></div>
     <input type="range" class="bright" id="bright" min="1" max="100" value="6" aria-label="Luminosità">
     <div id="tempwrap">
      <div class="rowlabel"><span>Temperatura bianco</span><b id="tval">—</b></div>
      <input type="range" class="temp" id="temp" min="2700" max="6500" step="100" value="2700" aria-label="Temperatura bianco">
     </div>
     <div class="rowlabel"><span>Preset</span></div>
     <div class="presets" id="presets">
      <button class="preset" data-preset="notte"><i style="background:#ff7a00"></i>Notte</button>
      <button class="preset" data-preset="calda"><i style="background:#ffb46b"></i>Calda</button>
      <button class="preset" data-preset="neutra"><i style="background:#ffe7c4"></i>Neutra</button>
      <button class="preset" data-preset="fredda"><i style="background:#dbeafe"></i>Fredda</button>
     </div>
     <div class="rowlabel"><span>Colore — tocca o trascina</span><b id="cval"></b></div>
     <div class="wheelwrap"><div class="wheel" id="wheel" role="slider" aria-label="Ruota colori"><div class="marker" id="marker"></div></div></div>
     <div class="rowlabel"><span>Colori rapidi</span></div>
     <div class="colors" id="colors"></div>
    </div>
    <button class="bigoff" id="bigoff"></button>
   </div>
  </div>`;
  const q=id=>this.shadowRoot.querySelector("#"+id);
  this._q=q;
  // colori rapidi
  JL_PALETTE.forEach(col=>{
   const b=document.createElement("button");b.className="sw";b.style.background=col;b.setAttribute("aria-label","Colore "+col);
   b.addEventListener("click",()=>{const[h,s]=jlHexHs(col);this._call({hs_color:[h,s]});});
   q("colors").appendChild(b);
  });
  // tile: tocco on/off, pressione lunga modale (solo colori)
  const tile=q("tile");let timer=null,long=false,sx=0,sy=0;
  const cancel=()=>{clearTimeout(timer);timer=null;tile.classList.remove("pressing");};
  tile.addEventListener("pointerdown",e=>{long=false;sx=e.clientX;sy=e.clientY;
   if(!this._isColor())return;
   tile.classList.add("pressing");
   timer=setTimeout(()=>{long=true;cancel();this._open();},500);});
  tile.addEventListener("pointermove",e=>{if(timer&&Math.hypot(e.clientX-sx,e.clientY-sy)>12)cancel();});
  ["pointerup","pointercancel","pointerleave"].forEach(ev=>tile.addEventListener(ev,cancel));
  tile.addEventListener("contextmenu",e=>e.preventDefault());
  tile.addEventListener("click",()=>{if(long){long=false;return;}this._toggle();});
  tile.addEventListener("keydown",e=>{
   if(e.key==="Enter"||e.key===" "){e.preventDefault();this._toggle();}
  });
  q("close").addEventListener("click",()=>this._close());
  q("backdrop").addEventListener("click",e=>{if(e.target===q("backdrop"))this._close();});
  this._esc=e=>{if(e.key==="Escape"&&this._modalOpen)this._close();};
  document.addEventListener("keydown",this._esc);
  q("bigoff").addEventListener("click",()=>this._toggle());
  const bright=q("bright"),temp=q("temp");
  [bright,temp].forEach(el=>{
   el.addEventListener("pointerdown",()=>this._interacting=true);
   ["pointerup","pointercancel","change"].forEach(ev=>el.addEventListener(ev,()=>{this._interacting=false;this._sync();}));
  });
  bright.addEventListener("input",()=>{q("bval").textContent=bright.value+"%";this._callSoon({brightness_pct:Number(bright.value)});});
  temp.addEventListener("input",()=>{q("tval").textContent=temp.value+"K";this._callSoon({color_temp_kelvin:this._temp(Number(temp.value))});});
  q("presets").querySelectorAll(".preset").forEach(btn=>btn.addEventListener("click",()=>{
   const p=btn.dataset.preset;
   if(p==="notte")this._call({hs_color:[30,100],brightness_pct:6});
   else if(p==="calda")this._call({color_temp_kelvin:this._temp(2700),brightness_pct:30});
   else if(p==="neutra")this._call({color_temp_kelvin:this._temp(4000),brightness_pct:60});
   else this._call({color_temp_kelvin:this._temp(6500),brightness_pct:100});
  }));
  // ruota colori
  const wheel=q("wheel");let dragging=false;
  const pick=e=>{
   const rect=wheel.getBoundingClientRect(),r=rect.width/2;
   let dx=e.clientX-rect.left-r,dy=e.clientY-rect.top-r,dist=Math.hypot(dx,dy);
   if(dist>r){dx*=r/dist;dy*=r/dist;dist=r;}
   const hue=(Math.atan2(dy,dx)*180/Math.PI+90+360)%360,sat=Math.min(1,dist/r)*100;
   this._setMarker(hue,sat);
   q("cval").textContent=Math.round(hue)+"° · "+Math.round(sat)+"%";
   this._callSoon({hs_color:[hue,sat]});
  };
  wheel.addEventListener("pointerdown",e=>{dragging=true;this._interacting=true;try{wheel.setPointerCapture(e.pointerId);}catch(_){}pick(e);});
  wheel.addEventListener("pointermove",e=>{if(dragging)pick(e);});
  ["pointerup","pointercancel"].forEach(ev=>wheel.addEventListener(ev,()=>{dragging=false;this._interacting=false;this._sync();}));
 }
 disconnectedCallback(){if(this._esc)document.removeEventListener("keydown",this._esc);this._close();}
 openModal(){this._open();}
 _open(){if(!this._isColor())return;this._modalOpen=true;this._q("backdrop").classList.add("open");this._sync();}
 _close(){this._modalOpen=false;this._q?.("backdrop")?.classList.remove("open");}
 _setMarker(hue,sat){
  const wheel=this._q("wheel"),marker=this._q("marker");if(!wheel||!marker)return;
  const r=wheel.clientWidth/2,rad=(hue-90)*Math.PI/180;
  marker.style.left=(r+Math.cos(rad)*(sat/100)*r)+"px";
  marker.style.top=(r+Math.sin(rad)*(sat/100)*r)+"px";
  marker.style.background=jlHsvHex(hue,sat/100);
 }
 _sync(){
  if(!this._q||!this._config)return;
  const q=this._q,s=this._state(),on=s?.state==="on",color=this._isColor(),pct=this._pct(),col=this._color();
  const name=this._config.name||s?.attributes?.friendly_name||this._config.entity;
  q("tname").textContent=name;q("mname").textContent=name;
  q("tstate").textContent=this._label();q("mstate").textContent=this._label();
  q("ttoggle").classList.toggle("on",on);
  q("tile").setAttribute("aria-label",name+": tocco per accendere o spegnere"+(color?", tieni premuto per i colori":""));
  [q("tbulb"),q("mbulb")].forEach(b=>{b.style.background=col;
   b.style.boxShadow=on?`0 0 ${16+Math.max(.15,pct/100)*36}px ${col}`:"none";});
  q("tbarwrap").style.display=color?"block":"none";
  q("tbar").style.width=(on?pct:0)+"%";
  q("tfoot").innerHTML=color?`<span>Colore</span><b>Tieni premuto per i colori</b>`:`<span>Normale · senza colori</span><b>Solo on/off</b>`;
  q("modal").classList.toggle("off",!on);
  q("bigoff").classList.toggle("on",on);q("bigoff").textContent=on?"Spegni":"Accendi";
  if(document.activeElement!==q("bright"))q("bright").value=pct;
  q("bval").textContent=pct+"%";
  const a=s?.attributes||{};
  q("tempwrap").style.display=this._hasTemp()?"":"none";
  if(a.color_mode==="color_temp"&&a.color_temp_kelvin){
   if(document.activeElement!==q("temp"))q("temp").value=Math.round(this._temp(a.color_temp_kelvin)/100)*100;
   q("tval").textContent=Math.round(this._temp(a.color_temp_kelvin))+"K";
  }else q("tval").textContent="—";
  // preset selezionato
  let sel=null;
  if(on&&Array.isArray(a.hs_color)&&Math.abs(a.hs_color[0]-30)<12&&a.hs_color[1]>85&&pct<=10)sel="notte";
  else if(on&&a.color_mode==="color_temp"&&a.color_temp_kelvin){
   const k=this._temp(a.color_temp_kelvin);sel=k<=3000?"calda":k<=4500?"neutra":"fredda";
  }
  q("presets").querySelectorAll(".preset").forEach(b=>b.classList.toggle("sel",b.dataset.preset===sel));
  if(Array.isArray(a.hs_color)){
   q("cval").textContent=Math.round(a.hs_color[0])+"° · "+Math.round(a.hs_color[1])+"%";
   if(this._modalOpen)requestAnimationFrame(()=>this._setMarker(a.hs_color[0],a.hs_color[1]));
  }else q("cval").textContent="";
 }
}


// Dettaglio allarme (Fracarro Defender e simili): con backend >=0.3.0
// partizioni, linee, guasti e uscite arrivano dagli attributi del pannello;
// con backend più vecchi si degrada ai binary_sensor linea/guasto scoperti
// o configurati. Eventi recenti dal sensore dedicato configurabile
// (events_entity, default sensor.fracarro_defender_ultimo_evento, attributo
// events): se il sensore non esiste la sezione è assente, niente dati
// inventati. Visibilità identica alla card allarme: chi non può armare né
// disarmare non vede nulla; i permessi veri restano verificati lato server.
function jgAlarmAllowed(hass,entityId){
 const a=hass?.states[entityId]?.attributes||{},u=hass?.user||{};
 const inList=l=>Array.isArray(l)&&u.id&&l.includes(u.id);
 const def=!!a.default_admins&&!!u.is_admin;
 const arm=def||inList(a.arm_users),disarm=def||inList(a.disarm_users);
 return{arm,disarm,any:arm||disarm};
}
function jgAlarmLabel(state){
 return{disarmed:"Disarmato",armed_away:"Armato",armed_home:"Armato parziale",
  armed_night:"Armato notte",armed_vacation:"Armato vacanza",arming:"Inserimento…",
  disarming:"Disinserimento…",pending:"In attesa…",triggered:"ALLARME",
  unavailable:"Non disponibile",unknown:"Sconosciuto"}[state]||state||"—";
}
const JG_FAULT_SUFFIXES=["no_mains","low_battery","tamper","fault","overload"];
function jgAlarmDetailData(hass,config){
 const panel=hass?.states[config?.entity];
 const a=panel?.attributes||{};
 const states=hass?.states||{};
 const pick=(configured,discover)=>{
  const ids=Array.isArray(configured)&&configured.length?configured:discover();
  return ids.filter(id=>states[id]);
 };
 const lineIds=pick(config?.line_entities,()=>Object.keys(states)
  .filter(id=>id.startsWith("binary_sensor.")&&
   "aperta"in(states[id].attributes||{})&&"esclusa"in(states[id].attributes||{}))
  .sort((x,y)=>(parseInt(x.match(/(\d+)$/)?.[1])||0)-(parseInt(y.match(/(\d+)$/)?.[1])||0)));
 const faultIds=pick(config?.fault_entities,()=>JG_FAULT_SUFFIXES
  .map(s=>`binary_sensor.fracarro_defender_${s}`).filter(id=>states[id]));
 const lineLabel={alarm:"In allarme",excluded:"Esclusa",bypassed:"Bypassata",
  open:"Aperta",closed:"Chiusa"};
 // Backend >=0.3.0: dettaglio completo negli attributi del pannello.
 const lines=Array.isArray(a.lines)?a.lines.map(line=>{
  const state=line.alarm?"alarm":line.excluded?"excluded":line.bypassed?"bypassed"
   :line.open?"open":"closed";
  return{number:line.number,name:line.name||`Linea ${line.number??""}`.trim(),
   state,label:lineLabel[state]};
 }):lineIds.map(id=>{
  const st=states[id],at=st.attributes||{};
  const state=at.allarme?"alarm":at.esclusa?"excluded":at.bypassata?"bypassata"
   :(at.aperta||st.state==="on")?"open":"closed";
  const fixed=state==="bypassata"?"bypassed":state;
  return{id,name:at.friendly_name||id,state:fixed,label:lineLabel[fixed]};
 });
 const faultNames={tamper:"Tamper",low_battery:"Batteria",no_mains:"Rete 230V",
  fault:"Guasto",overload:"Sovraccarico"};
 const faults=(a.faults&&typeof a.faults==="object"&&!Array.isArray(a.faults))
  ?JG_FAULT_SUFFIXES.filter(k=>k in a.faults)
   .map(k=>({key:k,name:faultNames[k],active:!!a.faults[k]}))
  :faultIds.map(id=>({id,
   name:states[id].attributes?.friendly_name||id,
   active:states[id].state==="on"}));
 const outputs=Array.isArray(a.outputs)?a.outputs.map(out=>({
  number:out.number,
  name:out.name||`Uscita ${out.number??""}`.trim(),
  type:out.type||null,manual:out.manual??null,
  active:out.active??null,status:out.status||null,
 })):null;
 const eventsId=config?.events_entity||"sensor.fracarro_defender_ultimo_evento";
 const eventSensor=states[eventsId];
 const rawEvents=eventSensor?.attributes?.events;
 const eventIcon=type=>({alarm_triggered:"🚨",alarm_cleared:"✅",
  partition_armed:"🔒",partition_disarmed:"🔓",line_alarm_on:"🚪",
  line_alarm_off:"🚪"}[type]||(String(type||"").endsWith("_on")?"⚠️":"✓"));
 const events=eventSensor?(Array.isArray(rawEvents)?rawEvents:[]).slice(0,10).map(ev=>{
  if(typeof ev==="string")return{time:"",icon:"•",text:ev};
  const when=ev?.timestamp||ev?.time||ev?.when||"";
  const parsed=when?new Date(when):null;
  const time=parsed&&!isNaN(parsed)
   ?parsed.toLocaleTimeString("it-IT",{hour:"2-digit",minute:"2-digit"})
   :String(when||"");
  const label=String(ev?.label||ev?.description||ev?.message||ev?.type||"Evento");
  const detail=ev?.detail?String(ev.detail):"";
  return{time,icon:eventIcon(ev?.type),
   text:detail&&!label.includes(detail)?`${label} · ${detail}`:label};
 }):null;
 return{
  partitions:Array.isArray(a.partitions)?a.partitions:[],
  lines,faults,outputs,events,lineIds,faultIds,eventsId,
  linesTotal:a.lines_total??(lines.length||null),
  linesOpen:a.lines_open??lines.filter(l=>l.state==="open"||l.state==="alarm").length,
  linesExcluded:a.lines_excluded??lines.filter(l=>l.state==="excluded"||l.state==="bypassed").length,
 };
}
const JG_ALARM_DETAIL_CSS=`
 .ad-sec{margin-top:16px}
 .ad-sec h3{margin:0 0 8px;font-size:13px;font-weight:800;letter-spacing:.05em;
  text-transform:uppercase;color:var(--secondary-text-color,#a8adb3)}
 .ad-parts{display:grid;grid-template-columns:1fr 1fr;gap:9px}
 @media(max-width:380px){.ad-parts{grid-template-columns:1fr}}
 .ad-part{background:var(--secondary-background-color,#232527);border-radius:18px;padding:12px;min-width:0}
 .ad-part .ad-name{display:block;font-size:14.5px;font-weight:800;overflow-wrap:anywhere}
 .ad-part .ad-chip{margin-top:7px}
 .ad-rows{display:flex;flex-direction:column;gap:6px}
 .ad-dot{width:10px;height:10px;border-radius:50%;flex:none;background:#34d399}
 .ad-dot.warn{background:#fbbf24}.ad-dot.alarm{background:#f87171}.ad-dot.muted{background:#7d838a}
 .ad-faults{display:flex;flex-wrap:wrap;gap:7px}
 .ad-out-meta{color:var(--secondary-text-color,#a8adb3);font-size:12px}
 .ad-row{display:flex;align-items:center;gap:10px;min-width:0;
  background:var(--secondary-background-color,#232527);border-radius:14px;padding:9px 12px}
 .ad-row .ad-name{flex:1;min-width:0;font-size:14px;font-weight:600;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 .ad-chip{flex:none;font-size:11px;font-weight:800;letter-spacing:.04em;
  padding:4px 10px;border-radius:99px;text-transform:uppercase}
 .ad-chip.ok{background:rgba(52,211,153,.14);color:#34d399}
 .ad-chip.armed{background:rgba(248,113,113,.14);color:#f87171}
 .ad-chip.warn{background:rgba(251,191,36,.14);color:#fbbf24}
 .ad-chip.alarm{background:rgba(248,113,113,.18);color:#f87171}
 .ad-chip.muted{background:rgba(125,131,138,.16);color:#a8adb3}
 .ad-note{font-size:13px;color:var(--secondary-text-color,#a8adb3);line-height:1.45}
 .ad-ev{display:flex;gap:10px;font-size:13px;line-height:1.4;padding:7px 2px;
  border-bottom:1px solid var(--divider-color,rgba(255,255,255,.09))}
 .ad-ev:last-child{border-bottom:0}
 .ad-ev time{flex:none;color:var(--secondary-text-color,#a8adb3);font-variant-numeric:tabular-nums}
 .ad-ev span{min-width:0;overflow-wrap:anywhere}
 .ad-ev .ad-ev-ico{flex:none}
 .ad-action{width:100%;margin-top:16px;border:0;border-radius:999px;padding:13px;
  font:inherit;font-weight:800;font-size:14px;cursor:pointer}
 .ad-action.arm{background:rgba(248,113,113,.14);color:#f87171}
 .ad-action.disarm{background:rgba(248,113,113,.14);color:#f87171}
 .ad-foot-note{color:var(--secondary-text-color,#a8adb3);font-size:12.5px;
  text-align:center;margin-top:11px;line-height:1.45}`;
function jgAlarmDetailHtml(data){
 const chip=(cls,text)=>`<span class="ad-chip ${cls}">${jgEsc(text)}</span>`;
 let html="";
 if(data.partitions.length){
  html+=`<section class="ad-sec"><h3>Partizioni</h3><div class="ad-parts">${
   data.partitions.map(part=>{
    const base=part.name||"";
    const name=base?`Partizione ${part.number??""} · ${base}`.trim()
     :`Partizione ${part.number??""}`.trim();
    const state=part.alarm?chip("alarm","🚨 In allarme")
     :part.armed?chip("armed","🔒 Attiva"):chip("ok","🔓 Libera");
    return`<div class="ad-part"><span class="ad-name">${jgEsc(name)}</span>${state}</div>`;
   }).join("")}</div></section>`;
 }
 if(data.lines.length){
  const open=data.lines.filter(l=>l.state==="open"||l.state==="alarm").length;
  const excluded=data.lines.filter(l=>l.state==="excluded"||l.state==="bypassed").length;
  const cls={alarm:"alarm",open:"warn",excluded:"muted",bypassed:"muted",closed:"ok"};
  const dot={alarm:"alarm",open:"warn",excluded:"muted",bypassed:"muted",closed:""};
  html+=`<section class="ad-sec"><h3>Linee · ${open} aperte · ${excluded} escluse · ${data.lines.length} totali</h3>
   <div class="ad-rows">${data.lines.map(line=>
    `<div class="ad-row"><span class="ad-dot ${dot[line.state]}"></span><span class="ad-name">${jgEsc(line.name)}</span>${chip(cls[line.state],line.label)}</div>`
   ).join("")}</div></section>`;
 }else if(data.linesTotal!=null){
  html+=`<section class="ad-sec"><h3>Linee</h3><p class="ad-note">${jgEsc(data.linesOpen??0)} aperte su ${jgEsc(data.linesTotal)} totali. Il dettaglio per linea non è esposto da questa entità.</p></section>`;
 }
 if(data.faults.length){
  html+=`<section class="ad-sec"><h3>Guasti</h3><div class="ad-faults">${
   data.faults.map(f=>chip(f.active?"alarm":"ok",
    `${f.active?"⚠️":"✓"} ${f.name}`)).join("")}</div></section>`;
 }
 if(data.outputs?.length){
  html+=`<section class="ad-sec"><h3>Uscite (sola lettura)</h3><div class="ad-rows">${
   data.outputs.map(out=>{
    const state=out.active===true?chip("warn","Attiva")
     :out.active===false?chip("muted","Spenta"):chip("muted","Ignota");
    const meta=[out.manual===true?"manuale":out.manual===false?"automatica":null,
     out.type].filter(Boolean).join(" · ");
    return`<div class="ad-row"><span class="ad-name">${jgEsc(out.name)}${
     meta?` <span class="ad-out-meta">(${jgEsc(meta)})</span>`:""}</span>${state}</div>`;
   }).join("")}</div></section>`;
 }
 if(data.events){
  html+=`<section class="ad-sec"><h3>Eventi recenti</h3>${data.events.length
   ?data.events.map(ev=>`<div class="ad-ev"><time>${jgEsc(ev.time)}</time><span class="ad-ev-ico">${jgEsc(ev.icon||"•")}</span><span>${jgEsc(ev.text)}</span></div>`).join("")
   :`<p class="ad-note">Nessun evento recente.</p>`}</section>`;
 }
 return html||`<p class="ad-note">Nessun dettaglio esposto da questa entità.</p>`;
}

// ------------------------------------------------------------------ alarm
// Card allarme compatta: una riga, unico pulsante Arma/Disarma che apre la
// modale codice. Visibilita dai permessi esposti dall'entita (attributi
// arm_users/disarm_users/default_admins, es. Fracarro Defender): chi non puo
// ne armare ne disarmare non vede la card. Codice mai salvato: va al servizio
// alarm_control_panel, verifica e permessi restano lato HA. Nel tastierino,
// a sinistra dello 0, pulsante impronta: chiede la conferma Habix Confirm
// al backend allarme (fracarro_defender/fingerprint_start), che esegue il
// comando lato server dopo la firma biometrica; il codice resta alternativa
// e non va mai sul telefono. Senza Habix Confirm/telefono abbinato il
// pulsante mostra l'errore e il tastierino resta usabile.
// Apertura da notifica/link: ?habix-alarm=<entity_id> (o =1; legacy ?jarvis-alarm=) apre subito la
// modale dell'azione disponibile e rimuove il parametro, cosi chiudendola o
// ricaricando la pagina non si riapre.
class HabixAlarmCard extends HTMLElement{
 static getConfigElement(){return document.createElement("habix-alarm-card-editor");}
 static getStubConfig(hass){return{entity:jgStubEntity(hass,["alarm_control_panel"],"alarm_control_panel.esempio")};}
 constructor(){
  super();this.attachShadow({mode:"open"});this._code="";this._open=false;this._detailOpen=false;this._busy=false;this._err="";this._msg="";this._fpToken=0;
  this._urlHandler=()=>this._maybeOpenFromUrl();
 }
 connectedCallback(){
  window.addEventListener("location-changed",this._urlHandler);
  window.addEventListener("popstate",this._urlHandler);
  this._maybeOpenFromUrl();
 }
 disconnectedCallback(){
  window.removeEventListener("location-changed",this._urlHandler);
  window.removeEventListener("popstate",this._urlHandler);
  if(this._esc)document.removeEventListener("keydown",this._esc);
 }
 setConfig(config){if(!config.entity)throw new Error("entity richiesto");this._config=config;this._sig=null;this._render();this._maybeOpenFromUrl();}
 set hass(hass){this._hass=hass;this._render();this._maybeOpenFromUrl();}
 _maybeOpenFromUrl(){
  if(this._open||!this._config?.entity||!this._hass)return;
  let value;
  try{const params=new URLSearchParams(window.location.search);value=params.get("habix-alarm")??params.get("jarvis-alarm");}
  catch(e){return;}
  if(!value||(value!=="1"&&value!==this._config.entity))return;
  if(!this._state())return; // stato non ancora arrivato: riprova al prossimo hass
  const action=this._action();
  try{
   const url=new URL(window.location.href);
   url.searchParams.delete("habix-alarm");url.searchParams.delete("jarvis-alarm");
   history.replaceState(history.state,"",url.pathname+url.search+url.hash);
  }catch(e){}
  if(action)this._openModal();
 }
 getCardSize(){return this._allowed().any?1:0;}
 _state(){return this._hass?.states[this._config?.entity];}
 _allowed(){return jgAlarmAllowed(this._hass,this._config?.entity);}
 _armed(){const s=this._state()?.state;return s&&s.startsWith("armed");}
 _action(){ // azione proponibile ora, se permessa
  const al=this._allowed();
  if(this._armed()||this._state()?.state==="triggered")return al.disarm?"disarm":null;
  return al.arm?"arm":null;
 }
 _label(){return jgAlarmLabel(this._state()?.state);}
 _detail(){
  const a=this._state()?.attributes||{},parts=[];
  if(Array.isArray(a.partitions)&&a.partitions.length){
   const on=a.partitions.filter(p=>p.armed).map(p=>p.number);
   parts.push(on.length?`partizioni ${on.join("·")}`:"partizioni libere");
  }
  if(a.lines_total!=null)parts.push(a.lines_open?`${a.lines_open} linee aperte`:`${a.lines_total} linee chiuse`);
  return parts.join(" · ");
 }
 _render(){
  if(!this._config)return;
  if(this._open){this._syncModal();return;}
  if(this._detailOpen){this._syncDetail();return;}
  const detail=this._config.show_detail===false?null:jgAlarmDetailData(this._hass,this._config);
  const accentStyle=jgAccentStyle(this,this._config,this._hass);
  const sig=jgSig([this._config,accentStyle,jgEntitySig(this._hass,this._config.entity),
   detail?jgEntitiesSig(this._hass,[...detail.lineIds,...detail.faultIds,detail.eventsId]):null,
   this._hass?.user?.id||null,!!this._hass?.user?.is_admin]);
  if(sig===this._sig)return;this._sig=sig;
  const al=this._allowed();
  this.style.display=al.any?"":"none";
  if(!al.any){this.shadowRoot.innerHTML="";return;}
  const s=this._state(),armed=this._armed(),act=this._action();
  const name=this._config.name||s?.attributes?.friendly_name||"Allarme";
  const color=s?.state==="triggered"?"#ef5350":armed?"#f87171":"#34d399";
  const btn=act?`<button class="toggle ${act}" id="toggle">${act==="arm"?"Arma":"Disarma"}</button>`:"";
  const showDetail=this._config.show_detail!==false;
  const hint=showDetail
   ?`<div class="hint">${act?"<b>Tocca: codice</b> · ":""}<b>Tieni premuto: dettaglio</b></div>`:"";
  this.shadowRoot.innerHTML=`<style>${JG_BASE}
   ha-card{padding:12px 16px;cursor:pointer;user-select:none;-webkit-user-select:none;
    -webkit-touch-callout:none;touch-action:manipulation}
   .alarmRow{display:flex;align-items:center;gap:14px}
   .hint{color:var(--secondary-text-color,#a8adb3);font-size:12.5px;margin-top:11px;
    padding-top:10px;border-top:1px solid var(--divider-color,rgba(255,255,255,.09));text-align:center}
   .hint b{color:var(--primary-text-color,#f5f5f5)}
   .shield{width:40px;height:40px;flex:none;display:flex;align-items:center;justify-content:center;color:${color};${s?.state==="triggered"?"width:48px;height:48px;background:#ef5350;color:#fff;border-radius:50%":""}}
   .habix-accent .shield,.habix-neutra .shield{width:48px;height:48px;flex:0 0 48px;border-radius:14px;box-sizing:border-box;
    border:0;color:#fff;background:${s?.state==="triggered"?"#c62828":armed?"#8f3d46":"#1f6f63"}}
   .habix-neutra .shield{color:var(--habix-tile-icon-color,#d7dade);
    background:var(--habix-tile-background,#232527)}
   .habix-accent .shield ha-icon,.habix-neutra .shield ha-icon{--mdc-icon-size:28px}
   .habix-accent .name,.habix-neutra .name{font-size:14px;white-space:normal;overflow:visible;
    text-overflow:clip;overflow-wrap:anywhere}
   .habix-accent .detail,.habix-neutra .detail{font-size:12.5px;margin-top:2px;white-space:normal;
    overflow:visible;text-overflow:clip;overflow-wrap:anywhere}
   .habix-accent .toggle.arm,.habix-neutra .toggle.arm{background:rgba(143,61,70,.28)}
   .habix-accent .toggle.disarm,.habix-neutra .toggle.disarm{background:rgba(31,111,99,.28)}
   .shield ha-icon{--mdc-icon-size:${s?.state==="triggered"?"30px":"40px"}}
   .info{flex:1;min-width:0}.name{font-weight:700;font-size:15px;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
   .st{font-weight:700;color:${color}}
   .detail{color:var(--secondary-text-color,#a8adb3);font-size:13px;line-height:1.35;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
   .toggle{flex:none;border-radius:999px;padding:8px 14px;background:transparent;font-weight:700;font-size:13px;cursor:pointer}
   .toggle.arm{border:1px solid rgba(248,113,113,.55);color:#f87171}
   .toggle.disarm{border:1px solid rgba(52,211,153,.55);color:#34d399}
   .toggle:active{background:rgba(255,255,255,.08)}
   ${JG_ALARM_DETAIL_CSS}
   .backdrop{position:fixed;inset:0;background:rgba(0,0,0,.62);backdrop-filter:blur(3px);display:flex;align-items:flex-end;justify-content:center;z-index:9998;padding:0}
   .sheet{background:var(--ha-card-background,var(--card-background-color,#1b1c1e));color:var(--primary-text-color,#f5f5f5);border:1px solid var(--divider-color,rgba(255,255,255,.09));border-radius:28px 28px 0 0;width:min(420px,100%);max-height:92vh;overflow:auto;padding:18px 18px 24px;animation:jaup .25s ease;box-sizing:border-box}
   @media(min-width:640px){.backdrop{align-items:center;padding:20px}.sheet{border-radius:28px}}
   @keyframes jaup{from{transform:translateY(28px);opacity:.4}to{transform:none;opacity:1}}
   .grab{width:42px;height:5px;border-radius:99px;background:#3a3d40;margin:0 auto 14px}@media(min-width:640px){.grab{display:none}}
   .head{display:flex;align-items:center;gap:12px;text-align:left}
   .badge{width:56px;height:56px;border-radius:50%;display:grid;place-items:center;background:var(--secondary-background-color,#232527);flex:none;color:${color}}
   .badge ha-icon{--mdc-icon-size:30px}
   .head .name{font-size:18px}.head .state{font-size:13px;color:var(--secondary-text-color,#a8adb3);margin-top:2px}
   .close{margin-left:auto;width:38px;height:38px;border-radius:50%;border:0;background:var(--secondary-background-color,#232527);color:var(--primary-text-color,#f5f5f5);font-size:20px;cursor:pointer;flex:none}
   .dots{text-align:center;letter-spacing:12px;font-size:22px;min-height:36px;margin:16px 0 4px;color:#6fa8bb}
   .dots.err{color:#f87171;animation:shake .35s}
   @keyframes shake{0%,100%{transform:none}25%{transform:translateX(-7px)}75%{transform:translateX(7px)}}
   .pad{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:8px}
   .pad button{border:1px solid var(--divider-color,rgba(255,255,255,.09));background:var(--secondary-background-color,#232527);color:var(--primary-text-color,#f5f5f5);border-radius:16px;padding:14px 4px;font-size:18px;cursor:pointer;font:inherit}
   .pad button:active{background:#2b2e30}
   .pad button.fp{color:#cfe6ee;display:grid;place-items:center;background:linear-gradient(120deg,#1f4e5f,#2f4f74 55%,#4b3f6e);border-color:rgba(111,168,187,.5)}
   .pad button.fp ha-icon{--mdc-icon-size:26px}
   .pad button:disabled{opacity:.45}
   .row{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}
   .row button{border:0;border-radius:16px;padding:14px;font-size:15px;cursor:pointer;font:inherit}
   .cancel{background:var(--secondary-background-color,#232527);color:var(--primary-text-color,#f5f5f5)}.confirm{color:#fff;font-weight:700}
   .confirm.arm{background:#a33b3b}.confirm.disarm{background:#2e7d4f}
   .confirm:disabled{opacity:.45}
   .msg{min-height:18px;font-size:12px;color:#fbbf24;margin-top:10px;text-align:center}
  </style>
  <ha-card id="alarmCard" class="${accentStyle==="colorata"?"habix-accent":accentStyle==="neutra"?"habix-neutra":accentStyle==="originale"?"habix-originale":""}">
   <div class="alarmRow">
   <div class="shield${s?.state==='triggered'?" triggered":""}"><ha-icon icon="${s?.state==='triggered'?"mdi:shield-alert":armed?"mdi:shield-lock":"mdi:shield-off-outline"}"></ha-icon></div>
   <div class="info"><div class="name">${jgEsc(name)}</div>
    <div class="detail"><span class="st">${jgEsc(this._label())}</span>${this._detail()?` · ${jgEsc(this._detail())}`:""}</div></div>
   ${btn}
   </div>${hint}
  </ha-card><div id="modal"></div>`;
  this.shadowRoot.querySelector("#toggle")?.addEventListener("click",()=>this._openModal());
  this._bindPress(this.shadowRoot.querySelector("#alarmCard"));
 }
 _bindPress(card){
  // Tocco corto = tastierino codice, tocco lungo (500 ms) = dettaglio.
  // Il pulsante Arma/Disarma resta un tocco corto diretto.
  if(!card)return;
  let timer=null,long=false,sx=0,sy=0;
  const cancel=()=>{if(timer){clearTimeout(timer);timer=null;}};
  card.addEventListener("pointerdown",e=>{
   if(e.target.closest("button"))return;
   long=false;sx=e.clientX;sy=e.clientY;
   if(this._config.show_detail===false)return;
   timer=setTimeout(()=>{long=true;this._openDetail();},500);
  });
  card.addEventListener("pointermove",e=>{
   if(timer&&Math.hypot(e.clientX-sx,e.clientY-sy)>12)cancel();
  });
  card.addEventListener("pointerup",e=>{
   cancel();
   if(long){long=false;return;}
   if(e.target.closest("button"))return;
   this._openModal();
  });
  ["pointercancel","pointerleave"].forEach(ev=>card.addEventListener(ev,cancel));
  card.addEventListener("contextmenu",e=>e.preventDefault());
 }
 _openDetail(){
  if(!this._allowed().any)return;
  this._detailOpen=true;this._detailSig=null;
  this._esc=e=>{if(e.key==="Escape")this._closeDetail();};
  document.addEventListener("keydown",this._esc);
  this._renderDetail();
 }
 _closeDetail(){
  this._detailOpen=false;
  document.removeEventListener("keydown",this._esc);
  this._sig=null;this._render();
 }
 _renderDetail(){
  const modal=this.shadowRoot.querySelector("#modal");if(!modal)return;
  const s=this._state(),armed=this._armed();
  const name=this._config.name||s?.attributes?.friendly_name||"Allarme";
  modal.innerHTML=`<div class="backdrop" id="backdrop">
  <div class="sheet" role="dialog" aria-modal="true" aria-label="Dettaglio allarme">
   <div class="grab"></div>
   <div class="head"><div class="badge"><ha-icon icon="${s?.state==='triggered'?"mdi:shield-alert":armed?"mdi:shield-lock":"mdi:shield-off-outline"}"></ha-icon></div>
   <div style="min-width:0"><div class="name">${jgEsc(name)}</div><div class="state" id="detailState"></div></div>
   <button class="close" id="close" aria-label="Chiudi">✕</button></div>
   <div id="detailBody"></div>
   <div id="detailFooter"></div>
  </div></div>`;
  modal.querySelector("#backdrop").addEventListener("click",e=>{if(e.target.id==="backdrop")this._closeDetail();});
  modal.querySelector("#close").addEventListener("click",()=>this._closeDetail());
  this._syncDetail(true);
 }
 _syncDetail(force){
  // Aggiorna solo il corpo: backdrop e scroll della sheet restano fermi.
  if(!this._allowed().any){this._closeDetail();return;}
  const body=this.shadowRoot.querySelector("#detailBody");if(!body)return;
  const data=jgAlarmDetailData(this._hass,this._config);
  const sig=jgSig([this._state()?.state,data]);
  if(!force&&sig===this._detailSig)return;
  this._detailSig=sig;
  const stateEl=this.shadowRoot.querySelector("#detailState");
  if(stateEl)stateEl.textContent=this._label()+(this._detail()?` · ${this._detail()}`:"");
  body.innerHTML=jgAlarmDetailHtml(data);
  const footer=this.shadowRoot.querySelector("#detailFooter");
  if(footer){
   const act=this._action();
   footer.innerHTML=(act
    ?`<button class="ad-action ${act}" id="detailAction">${act==="arm"?"Arma con codice":"Disarma con codice"}</button>`:"")
    +`<div class="ad-foot-note">Card e dettaglio completamente invisibili agli utenti non autorizzati.<br>Arma/Disarma chiede codice o impronta, verificati lato Home Assistant.</div>`;
   footer.querySelector("#detailAction")?.addEventListener("click",()=>{
    this._closeDetail();this._openModal();});
  }
 }
 _openModal(){
  this._act=this._action();if(!this._act)return;
  this._code="";this._err="";this._msg="";this._open=true;this._renderModal();
  this._esc=e=>{if(e.key==="Escape")this._closeModal();};
  document.addEventListener("keydown",this._esc);
 }
 _closeModal(){
  this._open=false;this._code="";this._busy=false;this._msg="";this._fpToken++;
  document.removeEventListener("keydown",this._esc);
  this._sig=null;this._render(); // forza rimozione modale dal DOM
 }
 _renderModal(){
  const act=this._act,arm=act==="arm";
  const keys=["1","2","3","4","5","6","7","8","9","fp","0","⌫"];
  this._renderShell();
  const modal=this.shadowRoot.querySelector("#modal");
  const st=this._state(),armed=this._armed();
  modal.innerHTML=`<div class="backdrop" id="backdrop">
  <div class="sheet" role="dialog" aria-modal="true" aria-label="${arm?"Armare":"Disarmare"} l'allarme">
   <div class="grab"></div>
   <div class="head"><div class="badge"><ha-icon icon="${st?.state==='triggered'?"mdi:shield-alert":armed?"mdi:shield-lock":"mdi:shield-off-outline"}"></ha-icon></div>
   <div style="min-width:0"><div class="name">${arm?"Armare l'allarme?":"Disarmare l'allarme?"}</div><div class="state">Inserisci il codice utente o usa l\u2019impronta</div></div>
   <button class="close" id="close" aria-label="Chiudi">✕</button></div>
   <div class="dots" id="dots"></div>
   <div class="pad">${keys.map(k=>k==="fp"
     ?`<button data-k="fp" class="fp" id="fp" aria-label="${arm?"Arma":"Disarma"} con impronta" title="${arm?"Arma":"Disarma"} con impronta"><ha-icon icon="mdi:fingerprint"></ha-icon></button>`
     :`<button data-k="${k}">${k}</button>`).join("")}</div>
   <div class="row"><button class="cancel" id="cancel">Annulla</button>
   <button class="confirm ${act}" id="confirm">${arm?"Arma":"Disarma"}</button></div>
   <div class="msg" id="msg"></div>
  </div></div>`;
  modal.querySelector("#backdrop").addEventListener("click",e=>{if(e.target.id==="backdrop")this._closeModal();});
  modal.querySelector("#close").addEventListener("click",()=>this._closeModal());
  modal.querySelector("#cancel").addEventListener("click",()=>this._closeModal());
  modal.querySelector("#confirm").addEventListener("click",()=>this._confirm());
  modal.querySelectorAll(".pad button[data-k]").forEach(b=>b.addEventListener("click",()=>{
   const k=b.dataset.k;if(!k||this._busy)return;
   if(k==="fp"){this._fingerprint();return;}
   this._code=k==="⌫"?this._code.slice(0,-1):(this._code+k).slice(0,12);
   this._err="";this._msg="";this._syncModal();
  }));
  this._syncModal();
 }
 _renderShell(){ // card sotto la modale, senza ricrearla a ogni hass update
  const wasOpen=this._open;this._open=false;this._sig=null;this._render();this._open=wasOpen;
 }
 _syncModal(){
  const dots=this.shadowRoot.querySelector("#dots");if(!dots)return;
  dots.textContent=this._code?"●".repeat(this._code.length):"○○○○";
  dots.classList.toggle("err",!!this._err);
  const msg=this.shadowRoot.querySelector("#msg");if(msg)msg.textContent=this._err||this._msg;
  const confirm=this.shadowRoot.querySelector("#confirm");
  if(confirm)confirm.disabled=this._busy||!this._code;
  const fp=this.shadowRoot.querySelector("#fp");
  if(fp)fp.disabled=this._busy;
 }
 async _fingerprint(){
  if(this._busy)return;
  const token=++this._fpToken;
  this._busy=true;this._err="";this._msg="Apro Habix Confirm: conferma con l'impronta";this._syncModal();
  try{
   const started=await this._hass.callWS({type:"fracarro_defender/fingerprint_start",
    entity_id:this._config.entity,action:this._act});
   if(token!==this._fpToken)return;
   // Flusso diretto come Key Vault: Habix Confirm si apre da sola sopra
   // HA (prompt impronta automatico), alla conferma si chiude e si torna
   // qui. Companion Android vuole l'URI intent, non lo scheme grezzo.
   if(/Android/i.test(navigator.userAgent||"")&&started.challenge_id){
    window.location.href=`intent://challenge/${started.challenge_id}`+
     "#Intent;scheme=habixconfirm;package=it.habix.confirm;end";
   }else{
    this._msg="Apri Habix Confirm sul telefono e conferma con l'impronta";this._syncModal();
   }
   const deadline=Date.now()+90000;
   while(Date.now()<deadline){
    await new Promise(r=>{
     const timer=setTimeout(r,1500);
     const onVis=()=>{if(!document.hidden){clearTimeout(timer);
      document.removeEventListener("visibilitychange",onVis);r();}};
     document.addEventListener("visibilitychange",onVis);
    });
    if(token!==this._fpToken||!this._open)return;
    const result=await this._hass.callWS({type:"fracarro_defender/fingerprint_result",
     entity_id:this._config.entity,ref:started.ref});
    if(token!==this._fpToken||!this._open)return;
    if(result.state==="done"){this._closeModal();return;}
    if(result.state==="denied")throw new Error("Conferma rifiutata sul telefono: usa il codice");
    if(result.state==="error")throw new Error(result.error||"Comando non riuscito: usa il codice");
    if(result.state==="expired")break;
   }
   throw new Error("Tempo scaduto: riprova o usa il codice");
  }catch(e){
   if(token!==this._fpToken)return;
   this._busy=false;this._msg="";
   this._err=(e&&e.message)||"Impronta non disponibile: usa il codice";
   this._syncModal();
  }
 }
 async _confirm(){
  if(this._busy||!this._code)return;
  this._busy=true;this._err="";this._syncModal();
  const service=this._act==="arm"?"alarm_arm_away":"alarm_disarm";
  try{
   await this._hass.callService("alarm_control_panel",service,
    {entity_id:this._config.entity,code:this._code});
   this._closeModal();
  }catch(e){
   this._busy=false;this._code="";
   this._err=(e&&e.message)||"Comando non riuscito";
   this._syncModal();
  }
 }
}

// Card dettaglio allarme autonoma (sola lettura): stessa visibilità e stessi
// dati della modale dettaglio della card allarme. Arma/Disarma restano sulla
// habix-alarm-card con modale codice.
class HabixAlarmDetailCard extends HTMLElement{
 static getConfigElement(){return document.createElement("habix-alarm-detail-card-editor");}
 static getStubConfig(hass){return{entity:jgStubEntity(hass,["alarm_control_panel"],"alarm_control_panel.esempio")};}
 constructor(){super();this.attachShadow({mode:"open"});}
 setConfig(config){if(!config.entity)throw new Error("entity richiesto");this._config=config;this._sig=null;this._render();}
 set hass(hass){this._hass=hass;this._render();}
 getCardSize(){return jgAlarmAllowed(this._hass,this._config?.entity).any?6:0;}
 getGridOptions(){return{columns:12,min_columns:6,rows:"auto"};}
 _render(){
  if(!this._config)return;
  const allowed=jgAlarmAllowed(this._hass,this._config.entity);
  const data=allowed.any?jgAlarmDetailData(this._hass,this._config):null;
  const sig=jgSig([this._config,jgEntitySig(this._hass,this._config.entity),
   data?jgEntitiesSig(this._hass,[...data.lineIds,...data.faultIds,data.eventsId]):null,
   this._hass?.user?.id||null,!!this._hass?.user?.is_admin]);
  if(sig===this._sig)return;this._sig=sig;
  this.style.display=allowed.any?"":"none";
  if(!allowed.any){this.shadowRoot.innerHTML="";return;}
  const s=this._hass?.states[this._config.entity];
  const armed=s?.state?.startsWith("armed");
  const name=this._config.name||s?.attributes?.friendly_name||"Allarme";
  const color=s?.state==="triggered"?"#ef5350":armed?"#f87171":"#34d399";
  this.shadowRoot.innerHTML=`<style>${JG_BASE}
   ha-card{padding:16px}
   .head{display:flex;align-items:center;gap:12px}
   .badge{width:52px;height:52px;border-radius:50%;display:grid;place-items:center;flex:none;
    background:var(--secondary-background-color,#232527);color:${color}}
   .badge ha-icon{--mdc-icon-size:28px}
   .name{font-size:17px;font-weight:700;line-height:1.25;overflow-wrap:anywhere}
   .state{font-size:13px;color:${color};font-weight:700;margin-top:2px}
   ${JG_ALARM_DETAIL_CSS}
  </style><ha-card><div class="cover-wrap">
   <div class="head"><div class="badge"><ha-icon icon="${s?.state==='triggered'?"mdi:shield-alert":armed?"mdi:shield-lock":"mdi:shield-off-outline"}"></ha-icon></div>
   <div style="min-width:0"><div class="name">${jgEsc(name)}</div>
   <div class="state">${jgEsc(jgAlarmLabel(s?.state))}</div></div></div>
   ${jgAlarmDetailHtml(data)}
  </ha-card>`;
 }
}

// ------------------------------------------------------------------ cover
// Tende da sole/tapparelle. Config:
// {title?, icon?, cover_type?:awning|shutter,
//  entities:[entity_id|{entity,name?,icon?,cover_type?}],
//  group_entity?, group_name?, show_group?, show_estimated_note?}
// cover_type per singola cover vince sul globale; senza scelta esplicita
// device_class shutter/blind seleziona tapparella, altrimenti tenda da sole.
// Senza group_entity i comandi di gruppo vanno a tutte le cover configurate;
// con group_entity vanno solo a quella (gruppo HA/ESPSomfy gia' esistente).
const JC_FEATURES={open:1,close:2,set_position:4,stop:8};
function jcNormalizeCovers(config){
 const raw=Array.isArray(config?.entities)?config.entities:
  (Array.isArray(config?.covers)?config.covers:[]);
 return raw.map(item=>{
  if(typeof item==="string")return{entity:item};
  if(item&&typeof item==="object")return{
   entity:item.entity||item.entity_id,name:item.name,icon:item.icon,
   cover_type:["awning","shutter"].includes(item.cover_type)?
    item.cover_type:undefined};
  return null;
 }).filter(item=>item?.entity);
}
function jcCoverType(item,state,config){
 if(["awning","shutter"].includes(item?.cover_type))return item.cover_type;
 if(["awning","shutter"].includes(config?.cover_type))return config.cover_type;
 const deviceClass=state?.attributes?.device_class;
 if(["shutter","blind"].includes(deviceClass))return "shutter";
 return "awning";
}
function jcCoverPosition(state){
 const raw=state?.attributes?.current_position;
 if(raw===null||raw===undefined||raw==="")return null;
 const pos=Number(raw);
 return Number.isFinite(pos)?Math.max(0,Math.min(100,Math.round(pos))):null;
}
function jcCoverLabel(state){
 if(!state||["unavailable","unknown"].includes(state.state))
  return "Non disponibile";
 if(state.state==="opening")return "In apertura";
 if(state.state==="closing")return "In chiusura";
 const pos=jcCoverPosition(state);
 if(pos===100)return "Aperta";
 if(pos===0)return "Chiusa";
 if(pos!==null)return `Aperta al ${pos}%`;
 return state.state==="open"?"Aperta":"Chiusa";
}
function jcCoverSupports(state,feature){
 if(!state||["unavailable","unknown"].includes(state.state))return false;
 const features=Number(state.attributes?.supported_features);
 if(!Number.isFinite(features))return feature!=="set_position";
 return (features&JC_FEATURES[feature])!==0;
}
function jcCoverService(action,entityIds,position){
 const services={open:"open_cover",close:"close_cover",stop:"stop_cover",
  position:"set_cover_position"};
 const data={entity_id:entityIds.length===1?entityIds[0]:[...entityIds]};
 if(action==="position")data.position=Math.max(0,Math.min(100,Math.round(position)));
 return {domain:"cover",service:services[action],data};
}

function jcCoverUpdated(state){
 const raw=state?.last_changed||state?.last_updated;
 const date=raw?new Date(raw):null;
 if(!date||Number.isNaN(date.getTime()))return "—";
 return date.toLocaleTimeString("it-IT",{hour:"2-digit",minute:"2-digit"});
}
function jcCoverArt(position,uid,type="awning"){
 const pos=Math.max(0,Math.min(100,Number(position)||0));
 if(type==="shutter"){
  const bottom=38+112*(1-pos/100);
  let slats="";
  for(let y=42;y<bottom-3;y+=9){
   slats+=`<path d="M48 ${y.toFixed(1)}h124" stroke="#a8b4c2" stroke-width="2"/><path d="M48 ${(y+4).toFixed(1)}h124" stroke="#eef2f6" stroke-width="2"/>`;
  }
  const shutter=pos<98?`<path d="M46 36h128v${(bottom-36).toFixed(1)}H46z" fill="url(#shutter${uid})" stroke="#94a3b8" stroke-width="2"/>${slats}<rect x="42" y="${(bottom-4).toFixed(1)}" width="136" height="9" rx="4" fill="#94a3b8" stroke="#64748b" stroke-width="1.5"/>`:"";
  return `<svg viewBox="0 0 220 180" role="img" aria-label="Tapparella aperta al ${Math.round(pos)}%">
  <defs><linearGradient id="wall${uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbfdff"/><stop offset="1" stop-color="#cbd5e1"/></linearGradient>
  <radialGradient id="glass${uid}"><stop offset="0" stop-color="#4a718d"/><stop offset=".65" stop-color="#21394d"/><stop offset="1" stop-color="#91a6b8"/></radialGradient>
  <linearGradient id="shutter${uid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#dbe3ec"/><stop offset=".5" stop-color="#f7fafc"/><stop offset="1" stop-color="#c3cedb"/></linearGradient></defs>
  <rect x="28" y="10" width="164" height="158" rx="12" fill="url(#wall${uid})" stroke="#94a3b8" stroke-width="2"/>
  <rect x="46" y="34" width="128" height="122" rx="7" fill="url(#glass${uid})" stroke="#64748b" stroke-width="3"/>
  <path d="M110 36v118M48 96h124" stroke="#a8b4c2" stroke-width="2" opacity=".7"/>
  <circle cx="174" cy="42" r="13" fill="#f5b301" opacity=".9"/>
  <path d="M62 140 L118 48M88 148 L146 54" stroke="#fff" stroke-width="7" opacity=".13" stroke-linecap="round"/>
  ${shutter}
  <rect x="38" y="20" width="144" height="18" rx="8" fill="#e2e8f0" stroke="#94a3b8" stroke-width="2"/>
  <path d="M48 29h124" stroke="#a8b4c2" stroke-width="2"/>
  <rect x="40" y="154" width="140" height="8" rx="4" fill="#cbd5e1" stroke="#94a3b8"/></svg>`;
 }
 const t=pos/100,frontY=42+92*t,leftX=42-28*t,rightX=178+28*t;
 let scallop="";
 for(let i=0;i<6;i++){
  const x1=leftX+(rightX-leftX)*i/6,x2=leftX+(rightX-leftX)*(i+1)/6;
  scallop+=` Q ${((x1+x2)/2).toFixed(1)} ${(frontY+10).toFixed(1)} ${x2.toFixed(1)} ${frontY.toFixed(1)}`;
 }
 const folds=[.18,.36,.5,.64,.82].map(r=>{
  const xTop=42+136*r,xBot=leftX+(rightX-leftX)*r;
  return `<path d="M${xTop.toFixed(1)} 40 L${xBot.toFixed(1)} ${frontY.toFixed(1)}"/>`;
 }).join("");
 const fabric=pos>2?`<path d="M42 38 L${leftX.toFixed(1)} ${frontY.toFixed(1)}${scallop} L178 38 Z" fill="url(#fabric${uid})" stroke="#b8ad9c" stroke-width="2" stroke-linejoin="round"/><g fill="none" stroke="#c9bda9" stroke-width="2">${folds}</g>`:"";
 return `<svg viewBox="0 0 220 180" role="img" aria-label="Tenda da sole aperta al ${Math.round(pos)}%">
  <defs><linearGradient id="wall${uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbfdff"/><stop offset="1" stop-color="#cbd5e1"/></linearGradient>
  <radialGradient id="glass${uid}"><stop offset="0" stop-color="#38566f"/><stop offset=".72" stop-color="#1b3042"/><stop offset="1" stop-color="#8295a8"/></radialGradient>
  <linearGradient id="fabric${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7f2e8"/><stop offset="1" stop-color="#d8cebd"/></linearGradient></defs>
  <rect x="28" y="12" width="164" height="150" rx="12" fill="url(#wall${uid})" stroke="#94a3b8" stroke-width="2"/>
  <rect x="62" y="48" width="96" height="104" rx="7" fill="url(#glass${uid})" stroke="#64748b" stroke-width="3"/>
  <path d="M110 50v100M64 98h92" stroke="#a8b4c2" stroke-width="2" opacity=".75"/>
  <path d="M14 162h192" stroke="#94a3b8" stroke-width="4" stroke-linecap="round"/>
  <g stroke="#64748b" stroke-width="3" stroke-linecap="round"><path d="M34 162v-28M64 162v-28M94 162v-28M124 162v-28M154 162v-28M184 162v-28M24 134h172"/></g>
  <rect x="38" y="24" width="144" height="14" rx="7" fill="#e2e8f0" stroke="#94a3b8" stroke-width="2"/>
  ${fabric}</svg>`;
}
class HabixCoverCard extends HTMLElement{
 static getConfigElement(){return document.createElement("habix-cover-card-editor");}
 static getStubConfig(hass){
  const ids=Object.keys(hass?.states||{}).filter(id=>id.startsWith("cover."));
  return {title:"Tende",icon:"mdi:awning-outline",
   entities:ids.length?ids.slice(0,3):[
    {entity:"cover.tenda_balcone_soggiorno",name:"Tenda balcone soggiorno"},
    {entity:"cover.tenda_balcone_camera",name:"Tenda balcone camera"},
    {entity:"cover.tenda_balcone_studio",name:"Tenda balcone studio"}],
   show_group:true,show_estimated_note:false};
 }
 constructor(){super();this.attachShadow({mode:"open"});
  this._pending=new Map();this._draft=new Map();this._feedback=new Map();}
 setConfig(config){
  const covers=jcNormalizeCovers(config||{});
  if(!covers.length)throw new Error("entities richiesto: almeno una cover");
  this._config={...config};this._covers=covers;this._build();this._sync();
 }
 set hass(hass){this._hass=hass;this._sync();}
 getCardSize(){return 3+Math.ceil((this._covers?.length||1)/3)*5;}
 getGridOptions(){return{columns:12,min_columns:6,rows:"auto"};}
 disconnectedCallback(){
  for(const item of this._pending.values())clearTimeout(item.timer);
  this._pending.clear();
 }
 _state(id){return this._hass?.states?.[id];}
 _name(item){
  return item.name||this._state(item.entity)?.attributes?.friendly_name||
   item.entity;
 }
 _type(item){return jcCoverType(item,this._state(item.entity),this._config);}
 _types(){return this._covers.map(item=>this._type(item));}
 _groupIds(){
  return this._config.group_entity?[this._config.group_entity]:
   this._covers.map(c=>c.entity);
 }
 _groupSupports(action){
  return this._groupIds().some(id=>jcCoverSupports(this._state(id),action));
 }
 _snapshot(ids){
  return ids.map(id=>{const s=this._state(id);
   return [id,s?.state||null,jcCoverPosition(s)];});
 }
 _clearPending(key){
  const item=this._pending.get(key);
  if(item)clearTimeout(item.timer);
  this._pending.delete(key);
 }
 async _command(key,ids,action,position){
  const usable=ids.filter(id=>jcCoverSupports(this._state(id),
   action==="position"?"set_position":action));
  if(!usable.length||!this._hass?.callService)return;
  const before=this._snapshot(usable);
  this._clearPending(key);this._feedback.delete(key);
  const timer=setTimeout(()=>{
   if(this._pending.has(key)){
    this._pending.delete(key);
    this._feedback.set(key,"Comando non confermato");
    this._sync();
   }
  },10000);
  this._pending.set(key,{before,timer,action});
  this._sync();
  const call=jcCoverService(action,usable,position);
  try{
   await this._hass.callService(call.domain,call.service,call.data);
  }catch(e){
   this._clearPending(key);
   this._feedback.set(key,"Comando non riuscito");
   this._sync();
  }
 }
 _checkPending(){
  for(const [key,item] of [...this._pending.entries()]){
   const now=this._snapshot(item.before.map(x=>x[0]));
   if(JSON.stringify(now)!==JSON.stringify(item.before)){
    this._clearPending(key);this._feedback.delete(key);
   }
  }
 }
 _build(){
  const c=this._config;
  const showGroup=c.show_group!==false&&
   (this._covers.length>1||!!c.group_entity);
  this.shadowRoot.innerHTML=`<style>${JG_BASE}
   ha-card{display:block;padding:16px;height:auto;min-height:100%}
   .cover-wrap{container-type:inline-size}
   button{font:inherit}
   .head{display:flex;align-items:center;gap:12px;margin-bottom:14px}
   .logo{width:42px;height:42px;border-radius:12px;background:#f4f6f8;
    color:#315f7d;display:grid;place-items:center;flex:none}
   .logo ha-icon{--mdc-icon-size:27px}
   .head h2{font-size:18px;line-height:1.2;margin:0}
   .head p{margin:2px 0 0;color:var(--secondary-text-color,#a8adb3);font-size:13px}
   .group{background:var(--secondary-background-color,#232527);
    border:1px solid var(--divider-color,rgba(255,255,255,.07));border-radius:14px;
    display:${showGroup?"flex":"none"};align-items:center;gap:12px;
    padding:12px;margin-bottom:12px}
   .group-main{min-width:0;flex:1}.group b{font-size:15px}
   .group small{display:block;color:var(--secondary-text-color,#a8adb3);
    margin-top:2px;font-size:12px;line-height:1.35}
   .actions{display:flex;gap:8px;flex:none}
   .icon-btn{width:44px;height:44px;border-radius:12px;padding:0;
    border:1px solid var(--divider-color,rgba(255,255,255,.1));
    background:#2b2d30;color:#fff;cursor:pointer;display:grid;place-items:center}
   .icon-btn ha-icon{--mdc-icon-size:23px}
   .blinds{display:grid;grid-template-columns:1fr;gap:12px}
   @container (min-width:620px){.blinds{grid-template-columns:repeat(2,minmax(0,1fr))}}
   @container (min-width:980px){.blinds{grid-template-columns:repeat(3,minmax(0,1fr))}}
   .blind{container-type:inline-size;overflow:hidden;border-radius:18px;min-width:0;
    background:var(--ha-card-background,var(--card-background-color,#1b1c1e));
    border:1px solid var(--divider-color,rgba(255,255,255,.09))}
   .hero{padding:20px;background:var(--secondary-background-color,#232527)}
   .top{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}
   .name-wrap{display:flex;gap:8px;min-width:0;align-items:flex-start}
   .name-wrap ha-icon{--mdc-icon-size:21px;color:var(--secondary-text-color,#a8adb3);
    margin-top:1px;flex:none}
   .name{font-size:19px;font-weight:750;letter-spacing:-.3px;line-height:1.2;
    overflow-wrap:anywhere}
   .state{font-size:12px;color:var(--secondary-text-color,#a8adb3);margin-top:4px;
    line-height:1.35}
   .pill{font-size:10px;font-weight:750;letter-spacing:.3px;padding:7px 10px;
    border-radius:99px;background:rgba(111,168,187,.16);color:#8fc3d4;
    white-space:nowrap;height:max-content;flex:none}
   .pill.moving{background:rgba(245,179,1,.16);color:#f5b301}
   .pill.unavailable{background:rgba(248,113,113,.14);color:#f87171}
   .main{display:grid;grid-template-columns:190px minmax(0,1fr);
    align-items:center;gap:18px;margin-top:14px}
   .art{height:150px;display:grid;place-items:center;min-width:0}
   .art svg{width:190px;max-width:100%;height:150px;display:block}
   .pct{font-size:46px;font-weight:750;line-height:1;
    font-variant-numeric:tabular-nums}
   .pct small{font-size:18px;color:var(--secondary-text-color,#a8adb3)}
   .extension-label{font-size:9.5px;letter-spacing:.12em;
    color:var(--secondary-text-color,#a8adb3);margin-top:7px}
   .details{display:grid;grid-template-columns:1fr;gap:9px;margin-top:16px}
   .metric{background:var(--ha-card-background,var(--card-background-color,#1b1c1e));
    border-radius:14px;padding:10px 12px;min-width:0}
   .metric span{display:block;color:var(--secondary-text-color,#a8adb3);font-size:10px}
   .metric strong{display:block;font-size:13px;margin-top:4px;overflow-wrap:anywhere}
   .chips{display:none;flex-wrap:wrap;gap:7px;padding:14px 18px 12px}
   .chips.on{display:flex}
   .chip{border:0;font-size:10px;border-radius:99px;padding:7px 10px;
    background:var(--secondary-background-color,#232527);
    color:var(--secondary-text-color,#a8adb3);cursor:pointer}
   .chip.sel{background:#fff;color:#111;font-weight:750}
   .chip:disabled{opacity:.38;cursor:default}
   .slider-wrap{display:none;padding:2px 18px 14px}
   .slider-wrap.on{display:block}
   input[type=range]{width:100%;accent-color:#2f5f73;margin:0;cursor:pointer}
   input[type=range]:disabled{cursor:default;opacity:.45}
   .slider-labels{display:flex;justify-content:space-between;
    color:var(--secondary-text-color,#8d949b);font-size:11px;margin-top:5px}
   .controls{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;
    padding:14px 18px 18px}
   .chips.on + .slider-wrap.on + .controls{padding-top:0}
   .controls button{border:0;border-radius:14px;padding:11px 6px;
    background:var(--secondary-background-color,#232527);
    color:var(--primary-text-color,#f5f5f5);font-size:12px;font-weight:650;
    cursor:pointer;display:block}
   .controls button span{display:block;font-size:19px;line-height:1.15;margin-bottom:4px}
   .btn:active:not(:disabled),.icon-btn:active:not(:disabled),
   .chip:active:not(:disabled){transform:scale(.97)}
   .controls button:disabled,.icon-btn:disabled{opacity:.38;cursor:default}
   .primary{background:linear-gradient(120deg,#1f4e5f,#2f4f74 55%,#4b3f6e)!important;
    border:0!important;color:#fff!important}
   .feedback{min-height:17px;color:#f5b301;font-size:12px;padding:0 18px 14px}
   .feedback:empty{display:none}
   .group .feedback{padding:0;margin-top:6px}
   .note{color:var(--secondary-text-color,#8d949b);font-size:12px;
    line-height:1.45;margin:13px 2px 0}
   @container (max-width:430px){
    .main{grid-template-columns:168px minmax(0,1fr);gap:12px}
    .art{height:136px}.art svg{width:168px;height:136px}
    .pct{font-size:40px}.hero{padding:18px}
   }
   @container (max-width:350px){
    .main{grid-template-columns:146px minmax(0,1fr);gap:10px}
    .art{height:120px}.art svg{width:146px;height:120px}
    .pct{font-size:36px}.name{font-size:17px}.pill{padding:6px 8px}
   }
   @media(max-width:420px){ha-card{padding:13px}.group{align-items:flex-start}
    .actions{gap:6px}.icon-btn{width:41px;height:41px}}
  </style><ha-card><div class="cover-wrap">
   <div class="head">
    <div class="logo"><ha-icon data-role="header-icon" icon="${jgEsc(c.icon||"mdi:awning-outline")}"></ha-icon></div>
    <div><h2 data-role="card-title">${jgEsc(c.title||"Tende")}</h2><p data-role="subtitle"></p></div>
   </div>
   <section class="group" aria-label="Comando gruppo cover">
    <div class="group-main"><b data-role="group-name">${jgEsc(c.group_name||"Tutte le tende")}</b>
     <small data-role="group-state"></small>
     <div class="feedback" data-role="group-feedback"></div></div>
    <div class="actions">
     <button class="icon-btn" data-group="close" aria-label="Chiudi tutte" title="Chiudi tutte">
      <ha-icon icon="mdi:arrow-down"></ha-icon></button>
     <button class="icon-btn" data-group="stop" aria-label="Stop" title="Stop">
      <ha-icon icon="mdi:stop"></ha-icon></button>
     <button class="icon-btn primary" data-group="open" aria-label="Apri tutte" title="Apri tutte">
      <ha-icon icon="mdi:arrow-up"></ha-icon></button>
    </div>
   </section>
   <div class="blinds">
   ${this._covers.map((item,i)=>`
    <article class="blind" data-index="${i}">
     <div class="hero">
      <div class="top">
       <div class="name-wrap"><ha-icon data-role="icon"></ha-icon>
        <div><div class="name" data-role="name"></div>
        <div class="state" data-role="state"></div></div></div>
       <div class="pill" data-role="pill"></div>
      </div>
      <div class="main">
       <div class="art" data-role="art" aria-hidden="true"></div>
       <div>
        <div class="pct"><span data-role="pct"></span><small>%</small></div>
        <div class="extension-label" data-role="extension-label">ESTENSIONE</div>
        <div class="details">
         <div class="metric"><span>Stato</span>
          <strong data-role="metric-state"></strong></div>
         <div class="metric"><span>Aggiornato</span>
          <strong data-role="updated"></strong></div>
        </div>
       </div>
      </div>
     </div>
     <div class="chips" data-role="chips">${[0,25,50,75,100].map(pos=>
      `<button class="chip" data-preset="${pos}">${pos}%</button>`).join("")}</div>
     <div class="slider-wrap" data-role="slider-wrap">
      <input type="range" min="0" max="100" step="1" data-role="slider">
      <div class="slider-labels"><span>Chiusa</span><span>Aperta</span></div>
     </div>
     <div class="controls">
      <button data-action="close"><span>▼</span>Chiudi</button>
      <button data-action="stop"><span>■</span>Stop</button>
      <button class="primary" data-action="open"><span>▲</span>Apri</button>
     </div>
     <div class="feedback" data-role="feedback"></div>
    </article>`).join("")}
   </div>
   ${c.show_estimated_note?`<p class="note" data-role="estimated-note">La percentuale è stimata dai tempi di movimento e non è la posizione reale comunicata dal dispositivo. Aprendo o chiudendo del tutto, la stima si riallinea.</p>`:""}
  </div></ha-card>`;
  this.shadowRoot.querySelectorAll("[data-group]").forEach(btn=>{
   btn.addEventListener("click",()=>this._command(
    "group",this._groupIds(),btn.dataset.group));
  });
  this.shadowRoot.querySelectorAll(".blind").forEach((el,i)=>{
   const item=this._covers[i];
   el.querySelectorAll("[data-action]").forEach(btn=>{
    btn.addEventListener("click",()=>this._command(
     item.entity,[item.entity],btn.dataset.action));
   });
   el.querySelectorAll("[data-preset]").forEach(btn=>{
    btn.addEventListener("click",()=>this._command(
     item.entity,[item.entity],"position",Number(btn.dataset.preset)));
   });
   const slider=el.querySelector('[data-role="slider"]');
   slider.addEventListener("input",()=>{
    this._draft.set(item.entity,Number(slider.value));this._sync();
   });
   slider.addEventListener("change",()=>{
    const pos=Number(slider.value);this._draft.delete(item.entity);
    this._command(item.entity,[item.entity],"position",pos);
   });
  });
 }
 _sync(){
  if(!this._config||!this.shadowRoot.querySelector("ha-card"))return;
  this._checkPending();
  const c=this._config;
  const types=this._types();
  const allShutter=types.every(type=>type==="shutter");
  const allAwning=types.every(type=>type==="awning");
  const noun=this._covers.length===1?
   (allShutter?"tapparella":allAwning?"tenda":"cover"):
   (allShutter?"tapparelle":allAwning?"tende":"cover");
  if(!c.title)this.shadowRoot.querySelector('[data-role="card-title"]')
   .textContent=allShutter?"Tapparelle":allAwning?"Tende":"Cover";
  if(!c.icon)this.shadowRoot.querySelector('[data-role="header-icon"]')
   .setAttribute("icon",allShutter?"mdi:window-shutter":"mdi:awning-outline");
  if(!c.group_name){
   const groupName=this.shadowRoot.querySelector('[data-role="group-name"]');
   if(groupName)groupName.textContent=allShutter?"Tutte le tapparelle":
    allAwning?"Tutte le tende":"Tutte le cover";
  }
  const note=this.shadowRoot.querySelector('[data-role="estimated-note"]');
  if(note)note.textContent=allAwning?
   "La percentuale è stimata dai tempi di movimento: Somfy RTS non comunica la posizione reale. Aprendo o chiudendo del tutto, la stima si riallinea.":
   "La percentuale è stimata dai tempi di movimento e non è la posizione reale comunicata dal dispositivo. Aprendo o chiudendo del tutto, la stima si riallinea.";
  const subtitle=this.shadowRoot.querySelector('[data-role="subtitle"]');
  subtitle.textContent=`${this._covers.length} ${noun}`+
   (c.show_estimated_note?" · posizione stimata":"");
  const states=this._covers.map(item=>this._state(item.entity));
  const moving=states.filter(s=>["opening","closing"].includes(s?.state)).length;
  const unavailable=states.filter(s=>!s||
   ["unavailable","unknown"].includes(s.state)).length;
  const open=states.filter(s=>jcCoverPosition(s)===100||s?.state==="open").length;
  const closed=states.filter(s=>jcCoverPosition(s)===0||s?.state==="closed").length;
  const groupState=this.shadowRoot.querySelector('[data-role="group-state"]');
  if(groupState){
   const parts=[];
   if(open)parts.push(`${open} ${open===1?"aperta":"aperte"}`);
   if(closed)parts.push(`${closed} ${closed===1?"chiusa":"chiuse"}`);
   if(moving)parts.push(`${moving} in movimento`);
   if(unavailable)parts.push(`${unavailable} non ${unavailable===1?"disponibile":"disponibili"}`);
   groupState.textContent=parts.join(" · ")||`Comando unico per le ${noun} configurate`;
  }
  const groupFeedback=this.shadowRoot.querySelector('[data-role="group-feedback"]');
  if(groupFeedback)groupFeedback.textContent=this._pending.has("group")?
   "Comando inviato…":(this._feedback.get("group")||"");
  this.shadowRoot.querySelectorAll("[data-group]").forEach(btn=>{
   btn.disabled=!this._groupSupports(btn.dataset.group);
  });
  this.shadowRoot.querySelectorAll(".blind").forEach((el,i)=>{
   const item=this._covers[i],state=this._state(item.entity);
   const pos=jcCoverPosition(state);
   const draft=this._draft.get(item.entity);
   const shown=draft!==undefined?draft:pos;
   const unavailableCover=!state||
    ["unavailable","unknown"].includes(state.state);
   el.querySelector('[data-role="name"]').textContent=this._name(item);
   const coverType=this._type(item);
   el.querySelector('[data-role="icon"]').setAttribute("icon",
    item.icon||state?.attributes?.icon||
    (coverType==="shutter"?"mdi:window-shutter":"mdi:awning-outline"));
   el.querySelector('[data-role="extension-label"]').textContent=
    coverType==="shutter"?"APERTURA":"ESTENSIONE";
   const label=draft!==undefined?`Aperta al ${draft}%`:jcCoverLabel(state);
   el.querySelector('[data-role="state"]').textContent=label+
    (c.show_estimated_note&&!unavailableCover?" · posizione stimata":"");
   el.querySelector('[data-role="pct"]').textContent=
    shown===null?"—":String(shown);
   const movingCover=["opening","closing"].includes(state?.state);
   const pill=el.querySelector('[data-role="pill"]');
   pill.textContent=unavailableCover?"● NON DISPONIBILE":
    movingCover?"● IN MOVIMENTO":"● FERMA";
   pill.classList.toggle("moving",movingCover);
   pill.classList.toggle("unavailable",unavailableCover);
   el.querySelector('[data-role="metric-state"]').textContent=
    unavailableCover?"Non disponibile":
    state?.state==="opening"?"In apertura":
    state?.state==="closing"?"In chiusura":
    shown===100?"Aperta":shown===0?"Chiusa":
    shown!==null?"Aperta parzialmente":label;
   el.querySelector('[data-role="updated"]').textContent=jcCoverUpdated(state);
   const visual=shown!==null?shown:
    state?.state==="open"||state?.state==="opening"?100:
    state?.state==="closed"||state?.state==="closing"?0:50;
   const art=el.querySelector('[data-role="art"]');
   const artKey=`${coverType}:${visual}`;
   if(art.dataset.position!==artKey){
    art.dataset.position=artKey;
    art.innerHTML=jcCoverArt(visual,i,coverType);
   }
   const canPosition=jcCoverSupports(state,"set_position")&&pos!==null;
   el.querySelector('[data-role="chips"]').classList.toggle("on",canPosition);
   const sliderWrap=el.querySelector('[data-role="slider-wrap"]');
   sliderWrap.classList.toggle("on",canPosition);
   const slider=el.querySelector('[data-role="slider"]');
   slider.disabled=!canPosition;
   slider.setAttribute("aria-label",`Posizione ${this._name(item)}`);
   if(draft===undefined&&pos!==null)slider.value=String(pos);
   el.querySelectorAll("[data-preset]").forEach(btn=>{
    btn.disabled=!canPosition;
    btn.classList.toggle("sel",shown===Number(btn.dataset.preset));
   });
   el.querySelectorAll("[data-action]").forEach(btn=>{
    let disabled=!jcCoverSupports(state,btn.dataset.action);
    if(btn.dataset.action==="open"&&(pos===100||state?.state==="open"))disabled=true;
    if(btn.dataset.action==="close"&&(pos===0||state?.state==="closed"))disabled=true;
    btn.disabled=disabled;
   });
   el.querySelector('[data-role="feedback"]').textContent=
    this._pending.has(item.entity)?"Comando inviato…":
    (this._feedback.get(item.entity)||"");
   el.style.opacity=unavailableCover?".72":"";
  });
 }
}
globalThis.HabixCoverCardHelpers={normalizeCovers:jcNormalizeCovers,
 coverPosition:jcCoverPosition,coverLabel:jcCoverLabel,
 coverSupports:jcCoverSupports,coverService:jcCoverService,
 coverArt:jcCoverArt,coverUpdated:jcCoverUpdated,coverType:jcCoverType};


function defineHabixCard(name,cls){try{if(!customElements.get(name))customElements.define(name,cls);}catch(e){}try{const legacy=name.replace(/^habix-/,"jarvis-");if(!customElements.get(legacy))customElements.define(legacy,class extends cls{});}catch(e){}}
defineHabixCard("habix-camera-card",HabixCameraCard);
defineHabixCard("habix-preset-chips",HabixPresetChips);
defineHabixCard("habix-status-card",HabixStatusCard);
defineHabixCard("habix-chips-card",HabixChipsCard);
defineHabixCard("habix-tabs-card",HabixTabsCard);
defineHabixCard("habix-grid-card",HabixGridCard);
defineHabixCard("habix-light-card",HabixLightCard);
defineHabixCard("habix-alarm-card",HabixAlarmCard);
defineHabixCard("habix-alarm-detail-card",HabixAlarmDetailCard);
defineHabixCard("habix-cover-card",HabixCoverCard);
window.customCards=window.customCards||[];
window.customCards.push(
 {type:"habix-camera-card",preview:true,name:"Habix Camera",description:"Snapshot statico, live al tap, chip opzionali"},
 {type:"habix-preset-chips",preview:true,name:"Habix Preset Chips",description:"Preset a icona per select e climate"},
 {type:"habix-status-card",preview:true,name:"Habix Status",description:"Stato parlante, valore grande, aggregato o azione verticale"},
 {type:"habix-chips-card",preview:true,name:"Habix Chips",description:"Chip parlanti con stato e valore"},
 {type:"habix-tabs-card",preview:true,name:"Habix Tabs",description:"Tab a pillola segmentata con conteggio, ricordata per dispositivo"},
 {type:"habix-grid-card",preview:true,name:"Habix Grid",description:"Griglia responsive con colonne, aree nominate e auto-fill"},
 {type:"habix-light-card",preview:true,name:"Habix Light",description:"Tile luce compatta, tocco on/off, pressione lunga modale colori"},
 {type:"habix-alarm-card",preview:true,name:"Habix Alarm",description:"Allarme compatto: tocco codice o impronta, pressione lunga dettaglio, nascosta ai non autorizzati"},
 {type:"habix-alarm-detail-card",preview:true,name:"Habix Alarm Detail",description:"Dettaglio allarme: partizioni, linee, guasti, eventi, nascosta ai non autorizzati"},
 {type:"habix-cover-card",preview:true,name:"Habix Cover",description:"Tende da sole e tapparelle con gruppo, posizione, preset e comandi Apri/Stop/Chiudi"},
);
