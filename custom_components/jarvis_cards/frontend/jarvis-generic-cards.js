// Jarvis Cards — camera / preset chips / status
const JG_COLORS={red:["244,67,54","#ef5350"],green:["76,175,80","#66bb6a"],orange:["255,152,0","#ffa726"],amber:["255,179,64","#ffb340"],blue:["33,150,243","#42a5f5"],purple:["156,39,176","#ba68c8"],grey:["158,158,158","#bdbdbd"],gray:["158,158,158","#bdbdbd"],yellow:["255,193,7","#ffc107"]};
const jgColor=n=>JG_COLORS[n]||JG_COLORS.grey;
const jgEsc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const JG_BASE=`:host{display:block;width:100%;min-width:0;box-sizing:border-box}
 ha-card{background:var(--ha-card-background,var(--card-background-color,#1c1f27));border-radius:24px;box-shadow:var(--ha-card-box-shadow,none);color:var(--primary-text-color,#e8eaf0);height:100%;box-sizing:border-box;overflow:hidden}
 .muted{color:var(--secondary-text-color,#9aa3b2)}`;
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
function jgAgo(iso){
 if(!iso)return"";
 const min=Math.max(0,Math.round((Date.now()-new Date(iso).getTime())/60000));
 if(min<1)return"ora";if(min===1)return"1 min fa";if(min<60)return`${min} min fa`;
 const h=Math.round(min/60);return h===1?"1 h fa":`${h} h fa`;
}

// ------------------------------------------------------------------ camera
class JarvisCameraCard extends HTMLElement{
 constructor(){super();this.attachShadow({mode:"open"});this._live=false;}
 setConfig(config){if(!config.entity&&!config.snapshot_entity)throw new Error("entity richiesto");this._config=config;this._render();}
 set hass(hass){this._hass=hass;this._render();}
 getCardSize(){return 4;}
 getGridOptions(){return{columns:6,min_columns:4,rows:"auto"};}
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
   .cam{position:relative;aspect-ratio:16/9;cursor:pointer;background:linear-gradient(160deg,#333,#1d1d20);overflow:hidden}
   .cam img,.cam ha-camera-stream{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
   .cam::after{content:"";position:absolute;inset:0;background:linear-gradient(0deg,rgba(0,0,0,.5),transparent 45%);pointer-events:none}
   .name{position:absolute;left:14px;bottom:12px;font-weight:700;font-size:16px;color:#fff;text-shadow:0 1px 6px #000;z-index:2}
   .when{position:absolute;left:14px;bottom:36px;font-size:12px;color:#e3e6ea;text-shadow:0 1px 6px #000;z-index:2}
   .play{position:absolute;right:12px;bottom:12px;width:40px;height:40px;border-radius:50%;background:rgba(0,0,0,.55);display:grid;place-items:center;color:#fff;z-index:2}
   .play ha-icon{--mdc-icon-size:22px}
   .live{position:absolute;top:12px;left:12px;display:flex;align-items:center;gap:6px;background:rgba(200,30,30,.92);color:#fff;font-size:11px;font-weight:800;letter-spacing:.06em;padding:4px 10px;border-radius:99px;z-index:2}
   .live i{width:7px;height:7px;border-radius:50%;background:#fff;animation:blink 1.2s infinite}
   @keyframes blink{50%{opacity:.25}}
   .off-ico{position:absolute;inset:0;display:grid;place-items:center;color:#8a8f98}.off-ico ha-icon{--mdc-icon-size:48px}
   .chips{display:flex;gap:8px;padding:10px 12px 12px;flex-wrap:wrap}
   .chip{display:inline-flex;align-items:center;gap:6px;background:var(--secondary-background-color,#2a2a2c);color:var(--primary-text-color,#c9c9cd);font-size:12px;padding:6px 11px;border-radius:99px;border:1px solid transparent;font:inherit}
   .chip ha-icon{--mdc-icon-size:16px}
   .chip.warn{color:#ffb340}.chip.bad{color:#ff6b5e}
   button.chip{cursor:pointer}button.chip.on{color:#7ee2a0;border-color:rgba(126,226,160,.4)}
  </style><ha-card>
   <div class="cam" id="cam" title="${this._live?"Tocca per snapshot":"Tocca per live"}">
    ${this._live&&!offline?`<ha-camera-stream></ha-camera-stream><span class="live"><i></i>LIVE</span>`
      :pic&&!offline?`<img src="${jgEsc(pic)}" alt="">`:`<span class="off-ico"><ha-icon icon="mdi:cctv-off"></ha-icon></span>`}
    ${this._live?"":`<span class="when">${offline?"Offline":jgEsc(when)}</span>`}
    <span class="name">${jgEsc(name)}</span>
    ${this._live||offline?"":`<span class="play"><ha-icon icon="mdi:play"></ha-icon></span>`}
   </div>
   ${chips?`<div class="chips">${chips}</div>`:""}
  </ha-card>`;
  if(this._live&&live){
   const stream=this.shadowRoot.querySelector("ha-camera-stream");
   if(stream){stream.hass=this._hass;stream.stateObj=live;}
  }
  this.shadowRoot.querySelector("#cam")?.addEventListener("click",()=>{
   if(c.tap_action){jgAction(this,this._hass,c.tap_action,liveId);return;}
   if(offline)return;this._live=!this._live;this._render();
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
class JarvisPresetChips extends HTMLElement{
 constructor(){super();this.attachShadow({mode:"open"});}
 setConfig(config){if(!config.entity)throw new Error("entity richiesto");this._config=config;this._render();}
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
   .head b{display:block;font-size:16px}.head span{color:var(--secondary-text-color,#9aa3b2);font-size:13px}
   .presets{display:grid;grid-template-columns:repeat(${c.columns||4},1fr);gap:8px}
   .preset{background:var(--secondary-background-color,#242426);border:1.5px solid transparent;border-radius:16px;
    padding:12px 4px 10px;text-align:center;cursor:pointer;color:var(--primary-text-color,#c9c9cd);font:inherit;min-width:0}
   .preset ha-icon{--mdc-icon-size:22px;display:block;margin:0 auto 5px;opacity:.75}
   .preset .pl{font-size:12px;font-weight:600;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
   .preset.active{background:rgba(${rgb},.14);border-color:${fg};color:${fg}}
   .preset.active ha-icon{opacity:1}
   .preset.danger.active{background:rgba(255,107,94,.12);border-color:#ff6b5e;color:#ff8a7d}
   .empty{color:var(--secondary-text-color,#9aa3b2);font-size:13px}
   .divider{height:1px;background:var(--divider-color,rgba(255,255,255,.12));margin:14px 0 2px}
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
 armed_away:"Armato",armed_home:"Armato in casa",disarmed:"Disarmato",triggered:"Allarme",
 home:"Casa",not_home:"Fuori casa",unavailable:"Non disponibile",unknown:"Sconosciuto",
 heat:"Riscaldamento",cool:"Raffrescamento",idle:"In attesa",playing:"In riproduzione",paused:"In pausa"};
function jgDefaultTone(state){
 if(["on","open","unlocked","triggered"].includes(state))return"warn";
 if(["off","closed","locked","disarmed"].includes(state))return"ok";
 if(["unavailable","unknown"].includes(state))return"alarm";
 return"neutral";
}
class JarvisStatusCard extends HTMLElement{
 constructor(){super();this.attachShadow({mode:"open"});}
 setConfig(config){if(!config.entity&&!config.name)throw new Error("entity o name richiesto");this._config=config;this._render();}
 set hass(hass){this._hass=hass;this._render();}
 getCardSize(){return 1;}
 getGridOptions(){return{columns:6,min_columns:4,rows:"auto"};}
 _render(){
  if(!this._config)return;const c=this._config;
  const s=c.entity?this._hass?.states[c.entity]:undefined;
  const state=s?.state??"";
  const over=(c.state_map&&c.state_map[state])||{};
  const name=c.name||s?.attributes.friendly_name||c.entity;
  const label=over.label||c.label||JG_STATE_IT[state]||state||"—";
  let subtitle=over.subtitle||c.subtitle||"";
  if(!subtitle&&s?.attributes.allarmi_descrizione)
   subtitle=[].concat(s.attributes.allarmi_descrizione).join(", ");
  const icon=over.icon||c.icon||s?.attributes.icon||"mdi:information-outline";
  const tone=over.tone||c.tone||jgDefaultTone(state);
  const tones={ok:["52,199,89","#5ee08a"],alarm:["255,69,58","#ff7a6e"],warn:["255,179,64","#ffb340"],
   neutral:["158,158,158","#c9c9cd"],purple:["191,90,242","#d8a7f5"],blue:["66,165,245","#90caf9"]};
  const[rgb,fg]=over.color?jgColor(over.color):(tones[tone]||tones.neutral);
  this.shadowRoot.innerHTML=`<style>${JG_BASE}
   :host{container-type:inline-size}
   ha-card{cursor:pointer;${tone==="alarm"?`border:1px solid rgba(${rgb},.45)`:""}}
   .status{display:flex;align-items:center;gap:14px;padding:16px;box-sizing:border-box;max-width:100%;min-width:0}
   .ico{width:46px;height:46px;border-radius:50%;background:rgba(${rgb},.16);color:${fg};display:grid;place-items:center;flex:none}
   .ico ha-icon{--mdc-icon-size:24px}
   .t{flex:1;min-width:0}.t b{display:block;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
   .t span{color:var(--secondary-text-color,#9aa3b2);font-size:13px;line-height:1.35;display:block;white-space:normal;overflow-wrap:anywhere;word-break:break-word}
   .pill{font-size:11px;font-weight:800;letter-spacing:.05em;padding:5px 11px;border-radius:99px;flex:none;
    background:rgba(${rgb},.16);color:${fg};text-transform:uppercase}
   @container(max-width:320px){
    .status{gap:10px;padding:12px;flex-wrap:wrap;row-gap:8px}
    .ico{width:38px;height:38px}.ico ha-icon{--mdc-icon-size:20px}
    .t{flex:1 1 calc(100% - 48px)}
    .t b{font-size:15px;white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:anywhere}
    .pill{font-size:10px;padding:4px 8px;margin-left:48px}
   }
  </style><ha-card><div class="status">
   <span class="ico"><ha-icon icon="${jgEsc(icon)}"></ha-icon></span>
   <div class="t"><b>${jgEsc(name)}</b>${subtitle?`<span>${jgEsc(subtitle)}</span>`:""}</div>
   <span class="pill">${jgEsc(label)}</span>
  </div></ha-card>`;
  this.shadowRoot.querySelector("ha-card").addEventListener("click",()=>
   jgAction(this,this._hass,c.tap_action||{action:"more-info"},c.entity));
 }
}

// ------------------------------------------------------------------ tabs
// Tab a pillola segmentata: attivo pieno, conteggio, ricordata per dispositivo.
// Config: {id, tabs:[{label, icon, badge, card:{...}}]} oppure cards:[...] per tab.
class JarvisTabsCard extends HTMLElement{
 constructor(){super();this.attachShadow({mode:"open"});this._built={};}
 setConfig(config){
  if(!Array.isArray(config.tabs)||!config.tabs.length)throw new Error("tabs richiesto");
  this._config=config;
  this._id=config.id||config.tabs.map(t=>t.label||"").join("-");
  const saved=Number(localStorage.getItem("jarvis-tabs:"+this._id));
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
  localStorage.setItem("jarvis-tabs:"+this._id,String(i));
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
    background:var(--ha-card-background,var(--card-background-color,#1c2127));
    border:1px solid var(--divider-color,#2a313a);border-radius:999px;padding:5px;gap:4px;margin-bottom:14px}
   .tab{min-width:0;border:0;background:transparent;color:var(--secondary-text-color,#9aa3ad);
    font:inherit;font-weight:700;font-size:13px;padding:11px 4px;border-radius:999px;cursor:pointer;
    display:flex;align-items:center;justify-content:center;gap:5px;transition:.2s;white-space:nowrap;overflow:hidden}
   .tab ha-icon{--mdc-icon-size:17px;flex:none}
   .tab .lbl{min-width:0;overflow:hidden;text-overflow:ellipsis}
   .tab .n{font-size:11px;background:var(--secondary-background-color,#2a313a);color:var(--primary-text-color,#c7ced6);
    border-radius:999px;padding:2px 7px;font-weight:800;flex:none}
   .tab.active{background:var(--primary-text-color,#f2f4f7);color:var(--card-background-color,#111418);
    box-shadow:0 4px 14px rgba(0,0,0,.35)}
   .tab.active .n{background:var(--card-background-color,#111418);color:var(--primary-text-color,#fff)}
   .tab:not(.active):hover{color:var(--primary-text-color,#e6eaef)}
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

try{ if(!customElements.get("jarvis-camera-card")) customElements.define("jarvis-camera-card",JarvisCameraCard); }catch(e){}
try{ if(!customElements.get("jarvis-preset-chips")) customElements.define("jarvis-preset-chips",JarvisPresetChips); }catch(e){}
try{ if(!customElements.get("jarvis-status-card")) customElements.define("jarvis-status-card",JarvisStatusCard); }catch(e){}
try{ if(!customElements.get("jarvis-tabs-card")) customElements.define("jarvis-tabs-card",JarvisTabsCard); }catch(e){}
window.customCards=window.customCards||[];
window.customCards.push(
 {type:"jarvis-camera-card",name:"Jarvis Camera",description:"Snapshot statico, live al tap, chip opzionali"},
 {type:"jarvis-preset-chips",name:"Jarvis Preset Chips",description:"Preset a icona per select e climate"},
 {type:"jarvis-status-card",name:"Jarvis Status",description:"Stato parlante con pill colorata"},
 {type:"jarvis-tabs-card",name:"Jarvis Tabs",description:"Tab a pillola segmentata con conteggio, ricordata per dispositivo"},
);
