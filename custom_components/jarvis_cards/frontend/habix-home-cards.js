// Habix Cards — welcome / room / person / title
// Replica dello stile Lovelace Minimalist usato nella Home di Luca,
// senza button-card né template ULM.
const JC_COLORS = {
  red:    ["244,67,54",   "#ef5350"],
  yellow: ["255,193,7",   "#ffc107"],
  blue:   ["33,150,243",  "#42a5f5"],
  purple: ["156,39,176",  "#ba68c8"],
  green:  ["76,175,80",   "#66bb6a"],
  pink:   ["233,30,99",   "#f06292"],
  grey:   ["158,158,158", "#bdbdbd"],
  gray:   ["158,158,158", "#bdbdbd"],
  orange: ["255,152,0",   "#ffa726"],
};
const jcColor = (name) => JC_COLORS[name] || JC_COLORS.grey;
// Variante B approvata (render Luca): cerchi pieni con colori sobri
// distinti e icone bianche. I nomi colore restano quelli classici:
// green=verde petrolio, yellow=blu, purple=viola, orange=ambra/marrone.
const JC_HABIX_COLORS = {
  red:    ["143,61,70",   "#8f3d46"],
  yellow: ["47,95,127",   "#2f5f7f"],
  amber:  ["168,106,8",   "#a86a08"],
  blue:   ["47,95,127",   "#2f5f7f"],
  purple: ["91,74,138",   "#5b4a8a"],
  green:  ["31,111,99",   "#1f6f63"],
  pink:   ["122,74,114",  "#7a4a72"],
  grey:   ["70,84,94",    "#46545e"],
  gray:   ["70,84,94",    "#46545e"],
  orange: ["168,106,8",   "#a86a08"],
};
const JC_HABIX_DOTS = {green:"#34d399", blue:"#7fb0d8", amber:"#f5b301",
  yellow:"#f5b301", red:"#f87171", purple:"#a99ad6", grey:"#a8adb3"};
function jcHabixDot(button, state){
  if(button.status_dot === false || button.status_dot === "none") return null;
  if(button.status_dot) return JC_HABIX_DOTS[button.status_dot] || button.status_dot;
  if(button.badge_entity) return null; // il badge giallo è già l'indicatore
  if(button.badge_ws) return JC_HABIX_DOTS.blue;
  if(!button.state_entity || !state) return null;
  if(["closed","disarmed","home","on","locked"].includes(state))
    return state === "locked" ? JC_HABIX_DOTS.blue : JC_HABIX_DOTS.green;
  if(state.startsWith("armed") || ["open","opening","closing","unlocking"].includes(state))
    return JC_HABIX_DOTS.amber;
  if(["triggered","unavailable","unknown"].includes(state)) return JC_HABIX_DOTS.red;
  return JC_HABIX_DOTS.grey;
}
const jcHabixColor = (name) => JC_HABIX_COLORS[name] || JC_HABIX_COLORS.grey;
// Stanze Habix B (render approvato): stessa geometria classica, solo
// colori attenuati — [tinta temperatura, tinta icona grande, alpha cerchio]
// derivate dal colore stanza; nome bianco, icona mai bianca piena.
const JC_HABIX_ROOM_TINTS = {
  red:    ["#d99aa1", "#f0c6cb", ".38"],
  yellow: ["#9fc3dd", "#c7dfef", ".42"],
  blue:   ["#9fc3dd", "#c7dfef", ".42"],
  purple: ["#c4b7e6", "#ddd4f5", ".42"],
  green:  ["#8fc7bc", "#c2e6de", ".42"],
  amber:  ["#dcb27a", "#f0d9b5", ".40"],
  orange: ["#dcb27a", "#f0d9b5", ".40"],
  pink:   ["#cfa9c6", "#e8d3e3", ".42"],
  grey:   ["#aebbc4", "#d3dde3", ".40"],
  gray:   ["#aebbc4", "#d3dde3", ".40"],
};
// Risoluzione stile accenti condivisa (stessa logica in
// habix-generic-cards.js per la card Allarme):
// 1) accent_style esplicito vince: "habix"/"colorata" = B colorata,
//    "neutra" = A neutra, "originale"/"classic" = colori originali saturi;
// 2) assente o "auto": variabile CSS --habix-accent-style del tema
//    (neutra/colorata/originale), letta sull'host così vale anche il tema
//    impostato solo sulla vista;
// 3) fallback nome tema hass.themes.theme ("Habix Neutra"/"Habix
//    Colorata"/"Habix Originale"); senza tema Habix resta il classico.
function jcAccentStyle(host, config, hass){
  const explicit = String(config?.accent_style ?? "").trim().toLowerCase();
  if(explicit === "habix" || explicit === "colorata") return "colorata";
  if(explicit === "neutra") return "neutra";
  if(explicit === "originale" || explicit === "original") return "originale";
  if(explicit === "classic") return "classic";
  if(explicit && explicit !== "auto") return "classic";
  try{
    if(host && typeof getComputedStyle === "function"){
      const fromTheme = String(getComputedStyle(host)
        .getPropertyValue("--habix-accent-style") || "")
        .trim().toLowerCase().replace(/^["']|["']$/g, "");
      if(fromTheme === "neutra") return "neutra";
      if(fromTheme === "colorata" || fromTheme === "habix") return "colorata";
      if(fromTheme === "originale" || fromTheme === "original" ||
         fromTheme === "classic") return "originale";
    }
  }catch(e){ /* host non ancora connesso: si passa al nome tema */ }
  const themeName = String(hass?.themes?.theme || "").trim().toLowerCase()
    .replace(/[_-]+/g, " ").replace(/\s+/g, " ");
  if(themeName === "habix neutra") return "neutra";
  if(themeName === "habix colorata") return "colorata";
  if(themeName === "habix originale" || themeName === "habix original")
    return "originale";
  return "classic";
}
const jcAccentClass = (style) => style === "colorata" ? " habix-accent"
  : style === "neutra" ? " habix-neutra"
  : style === "originale" ? " habix-originale" : "";
const jcEsc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const jcNum = (v) => typeof v === "number" ? v.toLocaleString("it-IT",{maximumFractionDigits:1}) : v;
function jcStubEntity(hass, domains, fallback){
  const ids = Object.keys(hass?.states || {});
  return ids.find(id => domains.includes(id.split(".")[0])) || fallback;
}

function jcNavigate(path){
  history.pushState(null, "", path);
  window.dispatchEvent(new CustomEvent("location-changed", {detail:{replace:false}}));
}
function jcMoreInfo(el, entityId){
  el.dispatchEvent(new CustomEvent("hass-more-info", {detail:{entityId}, bubbles:true, composed:true}));
}
function jcAction(el, hass, action, entityId){
  if(!action || action.action === "none") return;
  const a = action.action;
  if(a === "navigate" && action.navigation_path) jcNavigate(action.navigation_path);
  else if(a === "url" && action.url_path) window.open(action.url_path, "_blank");
  else if(a === "more-info") jcMoreInfo(el, action.entity || entityId);
  else if(a === "toggle" && entityId){
    const domain = entityId.split(".")[0];
    hass?.callService(domain === "input_boolean" ? "input_boolean" : "homeassistant", "toggle", {entity_id: entityId});
  }
  else if((a === "call-service" || a === "perform-action") && (action.service || action.perform_action)){
    const [domain, service] = (action.service || action.perform_action).split(".");
    hass?.callService(domain, service, action.data || action.service_data || {}, action.target);
  }
}
// Firma di render: niente ricostruzione DOM per aggiornamenti estranei,
// altrimenti il browser perde l'ancora di scroll della plancia.
const jcSig = (v) => { try { return JSON.stringify(v); } catch(e){ return String(v); } };
function jcEntitySig(hass, id){
  const s = id ? hass?.states[id] : undefined;
  return s ? [s.state, s.attributes, s.last_changed] : null;
}
const JC_BASE = `
  :host{display:block;width:100%;min-width:0;max-width:100%;box-sizing:border-box}
  ha-card{background:var(--ha-card-background,var(--card-background-color,#1b1c1e));border-radius:18px;
    box-shadow:var(--ha-card-box-shadow,none);color:var(--primary-text-color,#f5f5f5);height:100%;
    width:100%;min-width:0;max-width:100%;box-sizing:border-box}
  .muted{color:var(--secondary-text-color,#a8adb3)}
`;


// ---------------------------------------------------------------- weather
const JC_WX_COND = {"sunny":"Soleggiato","clear-night":"Sereno","partlycloudy":"Parzialmente nuvoloso",
  "cloudy":"Nuvoloso","rainy":"Pioggia","pouring":"Pioggia intensa","snowy":"Neve",
  "snowy-rainy":"Neve e pioggia","fog":"Nebbia","hail":"Grandine","lightning":"Temporale",
  "lightning-rainy":"Temporale","windy":"Ventoso","windy-variant":"Ventoso","exceptional":"Eccezionale"};
function jcWxIcon(cond, size){
  const cloud = (fill, dy=0) => `<g fill="${fill}" transform="translate(0 ${dy})"><ellipse cx="27" cy="40" rx="17" ry="12"/><ellipse cx="40" cy="33" rx="14" ry="11"/><rect x="11" y="38" width="40" height="13" rx="6.5"/></g>`;
  const drops = `<g stroke="#42a5f5" stroke-width="4" stroke-linecap="round"><path d="M20 52l-3 7"/><path d="M33 52l-3 7"/><path d="M46 52l-3 7"/></g>`;
  let body;
  switch(cond){
    case "sunny": body = `<circle cx="32" cy="32" r="14" fill="#ffc107"/><g stroke="#ffc107" stroke-width="4" stroke-linecap="round"><path d="M32 6v7M32 51v7M6 32h7M51 32h7M13 13l5 5M46 46l5 5M51 13l-5 5M18 46l-5 5"/></g>`; break;
    case "clear-night": body = `<path d="M42 8a24 24 0 1 0 14 34A27 27 0 0 1 42 8z" fill="#ffd54f"/>`; break;
    case "partlycloudy": body = `<circle cx="42" cy="20" r="11" fill="#ffc107"/>${cloud("#eceff4",2)}`; break;
    case "rainy": case "pouring": body = cloud("#b8c0cf",-6) + drops; break;
    case "snowy": case "snowy-rainy": body = cloud("#dfe6f2",-6) + `<g fill="#90caf9"><circle cx="20" cy="54" r="3"/><circle cx="33" cy="58" r="3"/><circle cx="46" cy="54" r="3"/></g>`; break;
    case "hail": body = cloud("#b8c0cf",-6) + `<g fill="#b3e5fc"><circle cx="20" cy="54" r="3.4"/><circle cx="33" cy="58" r="3.4"/><circle cx="46" cy="54" r="3.4"/></g>`; break;
    case "lightning": case "lightning-rainy": body = cloud("#9aa7bd",-6) + `<path d="M34 44l-8 14h7l-4 9 12-15h-7l5-8z" fill="#ffc107"/>`; break;
    case "fog": body = cloud("#b8c0cf",-8) + `<g stroke="#90a4ae" stroke-width="4" stroke-linecap="round"><path d="M16 54h32M22 61h24"/></g>`; break;
    case "windy": case "windy-variant": body = `<g stroke="#90caf9" stroke-width="5" stroke-linecap="round" fill="none"><path d="M8 26h30a8 8 0 1 0-8-8"/><path d="M8 40h38a8 8 0 1 1-8 8"/></g>`; break;
    default: body = cloud("#b8c0cf");
  }
  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">${body}</svg>`;
}
const JC_WX_CACHE = new Map(); // entity -> {at, hourly, daily, promise}
const JC_WX_TTL = 10 * 60 * 1000;
async function jcWxForecast(hass, entityId){
  const hit = JC_WX_CACHE.get(entityId);
  if(hit && Date.now() - hit.at < JC_WX_TTL) return hit;
  if(hit?.promise) return hit.promise;
  const one = async (type) => {
    try{
      const res = await hass.callService("weather", "get_forecasts", {type}, {entity_id: entityId}, false, true);
      return res?.response?.[entityId]?.forecast || res?.[entityId]?.forecast || [];
    }catch(e){ return []; }
  };
  const promise = (async () => {
    const [hourly, daily] = await Promise.all([one("hourly"), one("daily")]);
    const entry = {at: Date.now(), hourly, daily};
    JC_WX_CACHE.set(entityId, entry);
    return entry;
  })();
  JC_WX_CACHE.set(entityId, {at: hit?.at || 0, hourly: hit?.hourly || [], daily: hit?.daily || [], promise});
  return promise;
}
function jcWxAgo(iso){
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if(min < 1) return "Aggiornato ora";
  if(min === 1) return "Aggiornato 1 minuto fa";
  if(min < 60) return `Aggiornato ${min} minuti fa`;
  const h = Math.round(min / 60);
  return h === 1 ? "Aggiornato 1 ora fa" : `Aggiornato ${h} ore fa`;
}
function jcWxCompass(deg){
  if(deg == null || isNaN(deg)) return "";
  return ["N","NE","E","SE","S","SO","O","NO"][Math.round(((deg % 360) + 360) % 360 / 45) % 8];
}
const JC_WX_CSS = `
  .wx-back{position:fixed;inset:0;z-index:999;background:rgba(5,7,10,.62);backdrop-filter:blur(3px);
    display:grid;place-items:center;padding:22px;box-sizing:border-box}
  .wx-dialog{width:min(580px,100%);max-height:92vh;overflow-y:auto;background:#1b1c1e;
    border:1px solid rgba(255,255,255,.09);border-radius:28px;box-shadow:0 30px 80px rgba(0,0,0,.65);
    color:#f5f5f5;font-family:system-ui,-apple-system,"Segoe UI",sans-serif}
  .wx-hero{padding:22px 24px 18px}
  .wx-top{display:flex;align-items:flex-start;justify-content:space-between}
  .wx-place{color:#a8adb3;font-size:13px}.wx-place b{display:block;color:#f5f5f5;font-size:20px;margin-top:1px}
  .wx-close{width:36px;height:36px;border-radius:50%;border:0;background:#232527;color:#a8adb3;font-size:18px;cursor:pointer}
  .wx-now{display:flex;align-items:center;gap:18px;margin-top:14px}
  .wx-temp{font-size:64px;font-weight:800;line-height:1;letter-spacing:-.02em}
  .wx-cond{font-size:17px;font-weight:700;margin-top:4px}
  .wx-sub{color:#a8adb3;font-size:13.5px;margin-top:3px}
  .wx-chips{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;padding:0 24px 18px}
  .wx-chip{background:#232527;border:1px solid rgba(255,255,255,.09);border-radius:18px;padding:12px 14px}
  .wx-chip .lab{color:#a8adb3;font-size:12px}
  .wx-chip .val{font-size:19px;font-weight:800;margin-top:4px}.wx-chip .val small{font-size:12.5px;color:#a8adb3;font-weight:600}
  .wx-section{padding:4px 24px 18px}
  .wx-section h2{font-size:13px;letter-spacing:.09em;text-transform:uppercase;color:#a8adb3;margin:10px 0 12px}
  .wx-hours{display:flex;gap:8px;overflow-x:auto;padding-bottom:6px;scrollbar-width:none}.wx-hours::-webkit-scrollbar{display:none}
  .wx-hour{flex:0 0 64px;text-align:center;background:#232527;border-radius:16px;padding:10px 4px 8px;box-sizing:border-box}
  .wx-hour.now-h{background:rgba(111,168,187,.16);outline:1px solid rgba(111,168,187,.45)}
  .wx-hour .h{font-size:12px;color:#a8adb3;font-weight:700}
  .wx-hour .t{font-weight:800}.wx-hour .p{font-size:11px;color:#6fa8bb;margin-top:3px;min-height:14px}
  .wx-bar{height:34px;display:flex;align-items:flex-end;justify-content:center;margin-top:6px}
  .wx-bar i{display:block;width:6px;border-radius:99px;background:#fbbf24}
  .wx-day{display:grid;grid-template-columns:52px 34px 1fr 150px;align-items:center;gap:10px;padding:9px 2px;border-top:1px solid rgba(255,255,255,.09)}
  .wx-day:first-child{border-top:0}.wx-day .d{font-weight:700;text-transform:capitalize}
  .wx-day .d small{display:block;color:#a8adb3;font-weight:600;font-size:11.5px}
  .wx-day .prec{color:#6fa8bb;font-size:12px;font-weight:700}
  .wx-range{display:flex;align-items:center;gap:9px;justify-content:flex-end;font-weight:700}
  .wx-range .lo{color:#a8adb3}.wx-track{width:74px;height:6px;border-radius:99px;background:rgba(255,255,255,.09);position:relative;flex:none}
  .wx-track i{position:absolute;top:0;height:6px;border-radius:99px;background:linear-gradient(90deg,#6fa8bb,#fbbf24,#ff7043)}
  .wx-foot{padding:0 24px 20px;color:#7d838a;font-size:12px;display:flex;justify-content:space-between;gap:12px}
  .wx-loading{padding:0 24px 22px;color:#a8adb3;font-size:14px}
  @media(max-width:560px){.wx-back{padding:0;place-items:end center}.wx-dialog{border-radius:28px 28px 0 0;width:100%;max-height:94vh}
    .wx-temp{font-size:54px}.wx-day{grid-template-columns:46px 30px 1fr 132px}.wx-track{width:52px}}
`;

// ---------------------------------------------------------------- welcome
class HabixWelcomeCard extends HTMLElement {
  static getConfigElement(){return document.createElement("habix-welcome-card-editor");}
  static getStubConfig(hass){return{weather_entity:jcStubEntity(hass,["weather"],"weather.casa")};}
  constructor(){ super(); this.attachShadow({mode:"open"}); this._feedback={}; this._feedbackTimers={}; this._badgeWs={}; this._badgeWsAt=0; this._badgeWsLoading=false; }
  setConfig(config){
    if(!config.weather_entity && !config.buttons) throw new Error("weather_entity o buttons richiesti");
    this._config = config;
    this._sig = null;
    this._render();
  }
  set hass(hass){ this._hass = hass; this._maybeBadgeWs(); this._render(); }
  async _maybeBadgeWs(){
    const types=[...new Set((this._config?.buttons||[]).map(b=>b.badge_ws).filter(Boolean))];
    if(!types.length || !this._hass?.callWS || this._badgeWsLoading) return;
    if(Date.now()-this._badgeWsAt<30000) return;
    this._badgeWsLoading=true;
    try{
      for(const type of types){
        try{ const res=await this._hass.callWS({type});
          this._badgeWs[type]=res?.count ?? res?.value ?? null;
        }catch(e){ this._badgeWs[type]=null; }
      }
      this._badgeWsAt=Date.now(); this._sig=null;
    } finally{ this._badgeWsLoading=false; this._render(); }
  }
  disconnectedCallback(){ document.removeEventListener("keydown", this._wxKey);
    Object.values(this._feedbackTimers || {}).forEach((t) => clearTimeout(t)); }
  getCardSize(){ return 4; }
  getGridOptions(){ return {columns:12, min_columns:6, rows:"auto"}; }
  _greeting(){
    const h = new Date().getHours();
    const g = h < 12 ? "Buongiorno" : h < 18 ? "Buon pomeriggio" : "Buonasera";
    return this._config.name ? `${g}, ${jcEsc(this._config.name)}!` : g;
  }
  _dateChip(){
    const d = new Date().toLocaleDateString("it-IT", {day:"numeric", month:"short"}).replace(".", "");
    const cond = this._hass?.states[this._config.weather_entity]?.state;
    const icons = {"sunny":"mdi:weather-sunny","clear-night":"mdi:weather-night","partlycloudy":"mdi:weather-partly-cloudy",
      "cloudy":"mdi:weather-cloudy","rainy":"mdi:weather-rainy","pouring":"mdi:weather-pouring","snowy":"mdi:weather-snowy",
      "snowy-rainy":"mdi:weather-snowy-rainy","fog":"mdi:weather-fog","hail":"mdi:weather-hail",
      "lightning":"mdi:weather-lightning","lightning-rainy":"mdi:weather-lightning-rainy",
      "windy":"mdi:weather-windy","windy-variant":"mdi:weather-windy-variant","exceptional":"mdi:weather-cloudy-alert"};
    const inner = `<ha-icon icon="${icons[cond] || "mdi:calendar"}"></ha-icon>${jcEsc(d)}`;
    return this._config.weather_entity && this._config.weather_detail !== false
      ? `<button class="date" id="wxchip" title="Dettaglio meteo">${inner}</button>`
      : `<span class="date">${inner}</span>`;
  }
  _weather(){
    const s = this._hass?.states[this._config.weather_entity];
    if(!s) return "";
    const cond = JC_WX_COND[s.state] || s.state;
    const temp = s.attributes.temperature;
    return `${cond}${temp != null ? " · " + jcNum(temp) + " °C" : ""}`;
  }
  _feedbackEntity(b){ return b.feedback_entity || (b.state_entity?.startsWith("lock.") ? b.state_entity : null); }
  _checkFeedback(){
    let changed = false;
    (this._config?.buttons || []).forEach((b, i) => {
      const fb = this._feedback[i];
      if(!fb || fb.phase !== "pending") return;
      const entityId = this._feedbackEntity(b);
      const obj = entityId ? this._hass?.states[entityId] : undefined;
      const confirmState = b.feedback_state || (entityId?.startsWith("lock.") ? "unlocked" : null);
      const lastUnlocked = obj?.attributes?.last_unlocked;
      const unlockedAt = lastUnlocked ? new Date(lastUnlocked).getTime() : NaN;
      const confirmed = (confirmState && obj?.state === confirmState) ||
        (lastUnlocked && lastUnlocked !== fb.baselineLastUnlocked && unlockedAt >= fb.startedAt - 2000);
      if(confirmed){
        clearTimeout(this._feedbackTimers[i]);
        this._feedback[i] = {...fb, phase:"success"};
        this._feedbackTimers[i] = setTimeout(() => {
          delete this._feedback[i]; this._sig = null; this._render();
        }, 8000);
        changed = true;
      }
    });
    return changed;
  }
  _startFeedback(b, i){
    const entityId = this._feedbackEntity(b);
    if(!entityId || this._feedback[i]?.phase === "pending") return false;
    clearTimeout(this._feedbackTimers[i]);
    this._feedback[i] = {phase:"pending", startedAt:Date.now(),
      baselineLastUnlocked:this._hass?.states[entityId]?.attributes?.last_unlocked || null};
    this._feedbackTimers[i] = setTimeout(() => {
      if(this._feedback[i]?.phase !== "pending") return;
      this._feedback[i] = {...this._feedback[i], phase:"error"};
      this._sig = null; this._render();
      this._feedbackTimers[i] = setTimeout(() => {
        delete this._feedback[i]; this._sig = null; this._render();
      }, 5000);
    }, 12000);
    this._sig = null; this._render();
    return true;
  }
  _button(b, i){
    const stateObj = b.state_entity ? this._hass?.states[b.state_entity] : undefined;
    const st = stateObj?.state;
    let over = (st && b.state_map && b.state_map[st]) || {};
    const fb = this._feedback[i];
    if(fb){
      const base = b.name || "Cancelletto";
      if(fb.phase === "pending")
        over = {name:b.feedback_pending_label || `${base}\ninvio…`, icon:b.icon || "mdi:gate", color:b.color || "yellow"};
      else if(fb.phase === "success")
        over = {name:b.feedback_label || `${base}\naperto ✓`, icon:"mdi:gate-open", color:"green"};
      else if(fb.phase === "error")
        over = {name:b.feedback_error_label || `${base}\nnon confermato`, icon:"mdi:alert-circle-outline", color:"red"};
    } else if(!Object.keys(over).length && b.state_entity?.startsWith("lock.")){
      if(st === "unlocked")
        over = {name:b.feedback_label || `${b.name || "Cancelletto"}\naperto ✓`, icon:"mdi:gate-open", color:"green"};
      else if(st === "unlocking")
        over = {name:b.feedback_pending_label || `${b.name || "Cancelletto"}\ninvio…`, icon:b.icon || "mdi:gate", color:b.color || "yellow"};
    }
    // Fallback nativo per le cover (es. Basculante): anche senza state_map
    // in configurazione, aperta = rossa + garage-open, chiusa = verde.
    if(!Object.keys(over).length && b.state_entity?.startsWith("cover.")){
      const isClosed = stateObj?.attributes?.is_closed;
      if(st === "open" || st === "opening" || isClosed === false)
        over = {name:`${b.name || "Basculante"}\\n${st === "opening" ? "in apertura" : "aperta"}`,
          icon:"mdi:garage-open", color:"red"};
      else if(st === "closed" || st === "closing" || isClosed === true)
        over = {name:`${b.name || "Basculante"}\\n${st === "closing" ? "in chiusura" : "chiusa"}`,
          icon:"mdi:garage", color: st === "closing" ? "orange" : "green"};
    }
    const name = over.name || b.name || "";
    const icon = over.icon || b.icon || "mdi:gesture-tap-button";
    const accentStyle = this._accentStyle ||
      jcAccentStyle(this, this._config, this._hass);
    const [rgb, fg] = accentStyle === "colorata"
      ? jcHabixColor(over.color || b.color) : jcColor(over.color || b.color);
    const badgeVal = b.badge_ws ? this._badgeWs?.[b.badge_ws] : (b.badge_entity ? this._hass?.states[b.badge_entity]?.state : null);
    const badge = badgeVal != null && !["unknown","unavailable",""].includes(String(badgeVal)) && !(b.badge_ws && String(badgeVal)==="0")
      ? `<span class="bdg">${jcEsc(badgeVal)}</span>` : "";
    const dot = (accentStyle === "colorata" || accentStyle === "neutra")
      ? jcHabixDot(b, st) : null;
    return `<button class="scene${fb?.phase === "pending" ? " pending" : ""}" data-entity="${jcEsc(b.entity_id || "")}" aria-live="polite" style="--rgb:${rgb};--fg:${fg}">
      <span class="ic"><ha-icon icon="${jcEsc(icon)}"></ha-icon>${badge}${dot ? `<span class="dot" style="background:${jcEsc(dot)}"></span>` : ""}</span>
      <span class="nm">${jcEsc(name).replace(/\\n/g,"<br>")}</span></button>`;
  }
  _render(){
    if(!this._config) return;
    this._checkFeedback();
    const c0 = this._config;
    const wx = this._hass?.states[c0.weather_entity];
    const now = new Date();
    const accentStyle = jcAccentStyle(this, c0, this._hass);
    this._accentStyle = accentStyle;
    const sig = jcSig([c0, accentStyle,
      wx ? [wx.state, wx.attributes?.temperature] : null,
      c0.collapse_entity ? this._hass?.states[c0.collapse_entity]?.state : null,
      (c0.buttons || []).map((b) => [
        b.state_entity ? this._hass?.states[b.state_entity]?.state : null,
        b.state_entity ? this._hass?.states[b.state_entity]?.attributes?.is_closed : null,
        this._feedbackEntity(b) ? this._hass?.states[this._feedbackEntity(b)]?.state : null,
        this._feedbackEntity(b) ? this._hass?.states[this._feedbackEntity(b)]?.attributes?.last_unlocked : null,
        b.badge_entity ? this._hass?.states[b.badge_entity]?.state : null,
        b.badge_ws ? this._badgeWs?.[b.badge_ws] : null]),
      now.toDateString(), now.getHours(), this._feedback]);
    if(sig === this._sig) return;
    this._sig = sig;
    if(!this._built){
      this._built = true;
      this.shadowRoot.innerHTML = `<style>${JC_WX_CSS}</style><div id="card"></div><div id="wx"></div>`;
    }
    const c = this._config;
    const collapsed = c.collapse_entity && this._hass?.states[c.collapse_entity]?.state === "on";
    this.shadowRoot.querySelector("#card").innerHTML = `<style>${JC_BASE}
      .wrap{padding:18px}
      .top{display:grid;grid-template-columns:40px 1fr 40px;align-items:center;margin-bottom:14px}
      .chev{width:36px;height:36px;border-radius:50%;cursor:pointer;color:var(--secondary-text-color);
        transition:.25s;background:var(--secondary-background-color,#232527);border:0;padding:0;display:grid;place-items:center}
      .chev ha-icon{--mdc-icon-size:20px}
      .chev.closed{transform:rotate(-90deg)}
      .date{justify-self:center;display:inline-flex;align-items:center;gap:6px;border:0;cursor:pointer;font:inherit;
        background:var(--secondary-background-color,#232527);border-radius:999px;padding:6px 14px;
        font-size:13px;font-weight:600;color:var(--primary-text-color,#f5f5f5)}
      .date ha-icon{--mdc-icon-size:18px;color:#6fa8bb}
      :host{container-type:inline-size}
      .hi{font-size:clamp(18px,7.2cqw,28px);font-weight:800;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .weather{color:var(--secondary-text-color,#a8adb3);margin:8px 0 18px}
      .scene-label{font-size:15px;font-weight:700;margin-bottom:10px}
      .scenes{display:grid;grid-template-columns:repeat(var(--cols,3),1fr);gap:8px;align-items:start}
      .scene{border:0;cursor:pointer;background:transparent;color:var(--primary-text-color);
        padding:0;text-align:center;font:inherit;font-size:12px;font-weight:600;min-width:0;
        align-self:start;display:flex;flex-direction:column;align-items:center;justify-content:flex-start}
      .scene .ic{position:relative;width:min(56px,13cqw);height:min(56px,13cqw);flex:0 0 auto;margin:0 auto 8px;border-radius:50%;display:grid;place-items:center;
        background:var(--fg);color:#fff}
      .scene .ic ha-icon{--mdc-icon-size:min(28px,6.5cqw)}
      .scene .bdg{position:absolute;top:-4px;right:-4px;min-width:20px;height:20px;padding:0 5px;border-radius:999px;background:#fbbf24;color:#111;font-size:12px;font-weight:800;display:grid;place-items:center;box-sizing:border-box}
      .scene .nm{display:block;width:100%;min-height:2.5em;line-height:1.25;white-space:normal;
        overflow-wrap:normal;word-break:normal;hyphens:none;font-size:clamp(10.5px,3cqw,12px);letter-spacing:-.01em}
      .habix-accent .top,.habix-neutra .top{grid-template-columns:40px 1fr}
      .habix-accent .top>span:last-child,.habix-neutra .top>span:last-child{display:none}
      .habix-accent .date,.habix-neutra .date{justify-self:end;
        background:var(--habix-tile-background,#232527);
        color:var(--habix-tile-icon-color,#d7dade)}
      .habix-accent .date ha-icon,.habix-neutra .date ha-icon{color:#a8adb3}
      .habix-accent .scene-label,.habix-neutra .scene-label{
        background:var(--habix-scene-panel-background,#202124);
        border-radius:18px 18px 0 0;
        margin:0;padding:14px 16px 10px;font-size:13px;letter-spacing:.08em;
        text-transform:uppercase;color:var(--habix-scene-label-color,#d7dade)}
      .habix-accent .scenes,.habix-neutra .scenes{
        background:var(--habix-scene-panel-background,#202124);
        border-radius:0 0 18px 18px;padding:2px 12px 14px}
      .habix-accent .scene .ic{border:0;color:#fff;background:var(--fg);
        box-shadow:inset 0 1px 0 rgba(255,255,255,.10)}
      .habix-neutra .scene .ic{border:0;
        color:var(--habix-tile-icon-color,#d7dade);
        background:var(--habix-tile-background,#232527);
        box-shadow:inset 0 1px 0 rgba(255,255,255,.06)}
      .habix-accent .scene .dot,.habix-neutra .scene .dot{position:absolute;
        right:0;bottom:0;width:11px;height:11px;border-radius:50%;
        border:2px solid var(--habix-scene-panel-background,#202124);
        box-sizing:border-box}
      .habix-accent .scene .bdg{background:#f5b301;color:#17130a;
        border:2px solid #fff;box-shadow:none}
      .habix-neutra .scene .bdg{
        background:var(--habix-badge-background,#3a3d40);
        color:var(--habix-badge-color,#f5f5f5);
        border:2px solid var(--habix-scene-panel-background,#202124);
        box-shadow:none}
      .scene.pending .ic::after{content:"";position:absolute;inset:-5px;border-radius:50%;
        border:3px solid rgba(255,255,255,.18);border-top-color:#fff;animation:jc-spin .8s linear infinite}
      @keyframes jc-spin{to{transform:rotate(360deg)}}
    </style>
    <ha-card><div class="wrap${jcAccentClass(accentStyle)}">
      <div class="top">
        ${c.collapse_entity ? `<button class="chev ${collapsed ? "closed" : ""}" id="chev" aria-label="Mostra o nascondi scene"><ha-icon icon="mdi:chevron-up"></ha-icon></button>` : "<span></span>"}
        ${this._dateChip()}<span></span>
      </div>
      <div class="hi">${this._greeting()}</div>
      <div class="weather">${jcEsc(this._weather())}</div>
      ${collapsed ? "" : `<div class="scene-label">Scene</div><div class="scenes" style="--cols:${Math.min((c.buttons||[]).length||3,5)}">${(c.buttons || []).map((b, i) => this._button(b, i)).join("")}</div>`}
    </div></ha-card>`;
    this.shadowRoot.querySelector("#chev")?.addEventListener("click", () =>
      this._hass?.callService("input_boolean", "toggle", {entity_id: c.collapse_entity}));
    this.shadowRoot.querySelectorAll(".scene").forEach((el, i) => el.addEventListener("click", () => {
      const b = c.buttons[i];
      if(this._feedback[i]?.phase === "pending") return;
      this._startFeedback(b, i);
      jcAction(this, this._hass, b.tap_action || {action:"toggle"}, b.entity_id);
    }));
    this.shadowRoot.querySelector("#wxchip")?.addEventListener("click", () => this._openWeather());
  }
  async _openWeather(){
    const entityId = this._config.weather_entity;
    if(!entityId || !this._hass?.states[entityId]) return;
    this._wxOpen = true;
    this._wxKey = (e) => { if(e.key === "Escape") this._closeWeather(); };
    document.addEventListener("keydown", this._wxKey);
    const cached = JC_WX_CACHE.get(entityId);
    this._renderWeather(cached && Date.now() - cached.at < JC_WX_TTL ? cached : null);
    const data = await jcWxForecast(this._hass, entityId);
    if(this._wxOpen) this._renderWeather(data);
  }
  _closeWeather(){
    this._wxOpen = false;
    document.removeEventListener("keydown", this._wxKey);
    const wx = this.shadowRoot.querySelector("#wx");
    if(wx) wx.innerHTML = "";
  }
  _renderWeather(data){
    const c = this._config;
    const s = this._hass?.states[c.weather_entity];
    const wx = this.shadowRoot.querySelector("#wx");
    if(!s || !wx) return;
    const a = s.attributes;
    const today = data?.daily?.[0];
    const maxmin = today ? ` · max ${jcNum(today.temperature)}° · min ${jcNum(today.templow)}°` : "";
    const place = c.weather_place || "";
    const title = a.friendly_name || "Meteo";
    const chips = [
      a.humidity != null ? ["💧 Umidità", `${jcNum(a.humidity)}<small> %</small>`] : null,
      a.wind_speed != null ? ["🌬 Vento", `${jcNum(a.wind_speed)}<small> ${jcEsc(a.wind_speed_unit || "km/h")} ${jcWxCompass(a.wind_bearing)}</small>`] : null,
      a.pressure != null ? ["🧭 Pressione", `${jcNum(a.pressure)}<small> ${jcEsc(a.pressure_unit || "hPa")}</small>`] : null,
    ].filter(Boolean);
    let hoursHtml = "", daysHtml = "";
    if(data){
      const now = Date.now();
      const hours = (data.hourly || []).filter((f) => new Date(f.datetime).getTime() > now - 3600e3).slice(0, 12);
      if(hours.length){
        const temps = hours.map((f) => f.temperature);
        const lo = Math.min(...temps), hi = Math.max(...temps), span = Math.max(hi - lo, 0.1);
        hoursHtml = `<div class="wx-section"><h2>Prossime ore</h2><div class="wx-hours">${hours.map((f, i) => {
          const d = new Date(f.datetime);
          const label = i === 0 && d.getTime() <= now ? "Ora" : String(d.getHours()).padStart(2, "0");
          const prob = f.precipitation_probability;
          return `<div class="wx-hour${i === 0 ? " now-h" : ""}"><div class="h">${label}</div>${jcWxIcon(f.condition, 28)}
            <div class="t">${jcNum(f.temperature)}°</div>
            <div class="wx-bar"><i style="height:${10 + 24 * (f.temperature - lo) / span}px"></i></div>
            <div class="p">${prob ? "💧 " + jcNum(prob) + "%" : ""}</div></div>`;
        }).join("")}</div></div>`;
      }
      const days = (data.daily || []).slice(0, 7);
      if(days.length){
        const lo = Math.min(...days.map((f) => f.templow ?? f.temperature));
        const hi = Math.max(...days.map((f) => f.temperature));
        const span = Math.max(hi - lo, 0.1);
        daysHtml = `<div class="wx-section"><h2>Prossimi giorni</h2><div>${days.map((f, i) => {
          const d = new Date(f.datetime);
          const wd = i === 0 ? "Oggi" : d.toLocaleDateString("it-IT", {weekday:"short"}).replace(".", "");
          const dm = d.toLocaleDateString("it-IT", {day:"numeric", month:"short"}).replace(".", "");
          const fLo = f.templow ?? f.temperature;
          const left = 100 * (fLo - lo) / span, width = Math.max(100 * (f.temperature - fLo) / span, 8);
          const prob = f.precipitation_probability;
          return `<div class="wx-day"><div class="d">${jcEsc(wd)}<small>${jcEsc(dm)}</small></div>${jcWxIcon(f.condition, 30)}
            <div class="prec">${prob ? "💧 " + jcNum(prob) + "%" : ""}</div>
            <div class="wx-range"><span class="lo">${jcNum(fLo)}°</span>
            <span class="wx-track"><i style="left:${left}%;width:${width}%"></i></span>
            <span>${jcNum(f.temperature)}°</span></div></div>`;
        }).join("")}</div></div>`;
      }
    }
    wx.innerHTML = `<div class="wx-back" id="wxback"><div class="wx-dialog" role="dialog" aria-label="Dettaglio meteo">
      <div class="wx-hero"><div class="wx-top">
        <div class="wx-place">${jcEsc(place)}<b>${jcEsc(title)}</b></div>
        <button class="wx-close" id="wxclose" aria-label="Chiudi">✕</button></div>
        <div class="wx-now">${jcWxIcon(s.state, 92)}
          <div><div class="wx-temp">${a.temperature != null ? jcNum(a.temperature) + "°" : "—"}</div>
          <div class="wx-cond">${jcEsc(JC_WX_COND[s.state] || s.state)}</div>
          <div class="wx-sub">${jcWxAgo(s.last_updated)}${maxmin}</div></div></div></div>
      ${chips.length ? `<div class="wx-chips">${chips.map(([lab, val]) => `<div class="wx-chip"><div class="lab">${lab}</div><div class="val">${val}</div></div>`).join("")}</div>` : ""}
      ${data ? (hoursHtml + daysHtml || `<div class="wx-loading">Previsioni non disponibili.</div>`) : `<div class="wx-loading">Carico le previsioni…</div>`}
      <div class="wx-foot"><span>${jcEsc(a.attribution ? "Previsioni met.no" : "")}</span><span>${jcEsc(c.weather_entity)}</span></div>
    </div></div>`;
    wx.querySelector("#wxclose").addEventListener("click", () => this._closeWeather());
    wx.querySelector("#wxback").addEventListener("click", (e) => { if(e.target.id === "wxback") this._closeWeather(); });
  }
}

// ------------------------------------------------------------------- room
class HabixRoomCard extends HTMLElement {
  static getConfigElement(){return document.createElement("habix-room-card-editor");}
  static getStubConfig(hass){return{name:"Stanza",icon:"mdi:sofa",color:"yellow",
    entity:jcStubEntity(hass,["climate","sensor"],"sensor.temperatura")};}
  constructor(){ super(); this.attachShadow({mode:"open"}); }
  setConfig(config){
    if(!config.name) throw new Error("name richiesto");
    this._config = config;
    this._sig = null;
    this._render();
  }
  set hass(hass){ this._hass = hass; if(this._lightModal) this._lightModal.hass = hass; this._render(); }
  disconnectedCallback(){ this._lightModal?.remove(); this._lightModal = null; }
  getCardSize(){ return 3; }
  getGridOptions(){ return {columns:2, min_columns:2, rows:"auto"}; }
  _label(){
    const c = this._config;
    if(c.label) return c.label;
    const s = c.entity && this._hass?.states[c.entity];
    if(!s) return "—";
    const v = s.attributes.current_temperature ?? s.attributes.temperature ?? s.attributes.device_temperature;
    if(v != null) return jcNum(v) + " °C";
    if(c.entity.startsWith("weather.")) return s.attributes.temperature != null ? jcNum(s.attributes.temperature) + " °C" : "—";
    return "—";
  }
  _sub(sub){
    const s = this._hass?.states[sub.entity_id];
    const on = s && ["on","open","playing"].includes(s.state);
    const accentStyle = this._accentStyle ||
      jcAccentStyle(this, this._config, this._hass);
    const [rgb, fg] = accentStyle === "colorata" ? jcHabixColor(sub.color || "yellow") : jcColor(sub.color || "yellow");
    const icon = sub.icon || s?.attributes.icon || "mdi:lightbulb";
    return `<button class="sub ${on ? "on" : ""}" data-entity="${jcEsc(sub.entity_id)}"
      style="--rgb:${rgb};--fg:${fg}" title="${jcEsc(s?.attributes.friendly_name || sub.entity_id)}">
      <ha-icon icon="${jcEsc(icon)}"></ha-icon></button>`;
  }
  _isColorLight(entity){
    const modes = this._hass?.states[entity]?.attributes?.supported_color_modes || [];
    return entity.startsWith("light.") && modes.some((m) => ["hs","rgb","rgbw","rgbww","xy"].includes(m));
  }
  _openLightModal(sub){
    if(!customElements.get("habix-light-card")) return false;
    if(!this._lightModal){
      this._lightModal = document.createElement("habix-light-card");
      document.body.appendChild(this._lightModal);
    }
    this._lightModal.setConfig({entity:sub.entity_id, name:sub.name, icon:sub.icon, modal_only:true, invert_color_temp:!!sub.invert_color_temp});
    this._lightModal.hass = this._hass;
    this._lightModal.openModal();
    return true;
  }
  _render(){
    if(!this._config) return;
    const c = this._config;
    const accentStyle = jcAccentStyle(this, c, this._hass);
    this._accentStyle = accentStyle;
    const sig = jcSig([c, accentStyle, jcEntitySig(this._hass, c.entity),
      (c.sub_entities || []).map((sub) => jcEntitySig(this._hass, sub.entity_id))]);
    if(sig === this._sig) return;
    this._sig = sig;
    const habix = accentStyle === "colorata";
    const [rgb, fg] = habix ? jcHabixColor(c.color) : jcColor(c.color);
    const [tempTint, iconTint, bigAlpha] =
      JC_HABIX_ROOM_TINTS[c.color] || JC_HABIX_ROOM_TINTS.grey;
    this.shadowRoot.innerHTML = `<style>${JC_BASE}
      ha-card{margin:5px;width:calc(100% - 10px);height:auto;cursor:pointer;position:relative;aspect-ratio:1/1;min-height:132px;overflow:hidden;container-type:inline-size}
      .room{padding:16px 52px 16px 16px;height:100%;box-sizing:border-box;position:relative}
      b{display:block;font-size:18px;color:${fg};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;position:relative;z-index:2}
      .temp{color:${fg};font-size:14px;font-weight:700;opacity:.85;margin-top:2px;position:relative;z-index:2}
      .big{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);margin-top:25%;margin-left:-25%;width:75%;height:75%;max-width:none;max-height:none;border-radius:50%;background:rgba(${rgb},.2);color:${fg}}
      .big ha-icon{position:absolute;left:50%;top:50%;--mdc-icon-size:45cqw;transform:translate(-50%,-50%)}
      .subs{position:absolute;right:12px;top:12px;display:flex;flex-direction:column;gap:6px;z-index:2}
      .sub{width:30px;height:30px;border-radius:50%;border:0;cursor:pointer;display:grid;place-items:center;
        background:var(--secondary-background-color,#232527);color:var(--secondary-text-color,#a8adb3);padding:0}
      .sub ha-icon{--mdc-icon-size:17px}
      .sub.on{background:rgba(var(--rgb),.22);color:var(--fg)}
      .sub.pressing{outline:3px solid #fbbf24;outline-offset:2px;transform:scale(.94)}
      .habix-accent b{color:#f5f5f5}
      .habix-accent .temp{color:var(--habix-room-temp-color,${tempTint});opacity:1}
      .habix-accent .big{background:var(--habix-room-circle-background,rgba(${rgb},${bigAlpha}));
        color:var(--habix-room-icon-color,${iconTint})}
      .habix-accent .sub.on{background:var(--fg);color:#fff}
      .habix-neutra b{color:var(--primary-text-color,#f5f5f5)}
      .habix-neutra .temp{color:var(--secondary-text-color,#a8adb3);opacity:1}
      .habix-neutra .big{background:rgba(120,128,136,.28);
        color:var(--habix-tile-icon-color,#d7dade)}
      .habix-neutra .sub.on{background:var(--habix-badge-background,#3a3d40);
        color:var(--habix-badge-color,#f5f5f5)}
      .sub{-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none;touch-action:manipulation}
    </style>
    <ha-card><div class="room${jcAccentClass(accentStyle)}">
      <b>${jcEsc(c.name)}</b>
      <div class="temp">${jcEsc(this._label())}</div>
      <div class="subs">${(c.sub_entities || []).map((s) => this._sub(s)).join("")}</div>
      <div class="big"><ha-icon icon="${jcEsc(c.icon || "mdi:sofa-single")}"></ha-icon></div>
    </div></ha-card>`;
    this.shadowRoot.querySelector("ha-card").addEventListener("click", () => {
      const action = c.tap_action || (c.navigation_path ? {action:"navigate", navigation_path:c.navigation_path} : null);
      jcAction(this, this._hass, action, c.entity);
    });
    this.shadowRoot.querySelectorAll(".sub").forEach((el, i) => {
      const sub = (c.sub_entities || [])[i] || {entity_id:el.dataset.entity};
      let timer = null, long = false, sx = 0, sy = 0;
      const cancel = () => { clearTimeout(timer); timer = null; el.classList.remove("pressing"); };
      el.addEventListener("pointerdown", (e) => {
        e.stopPropagation(); long = false; sx = e.clientX; sy = e.clientY;
        if(!this._isColorLight(sub.entity_id)) return;
        el.classList.add("pressing");
        timer = setTimeout(() => { long = true; cancel(); this._openLightModal(sub); }, 500);
      });
      el.addEventListener("pointermove", (e) => {
        if(timer && Math.hypot(e.clientX - sx, e.clientY - sy) > 12) cancel();
      });
      ["pointerup","pointercancel","pointerleave"].forEach((ev) =>
        el.addEventListener(ev, (e) => { e.stopPropagation(); cancel(); }));
      el.addEventListener("contextmenu", (e) => { e.preventDefault(); e.stopPropagation(); });
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        if(long){ long = false; return; }
        jcAction(this, this._hass, {action:"toggle"}, el.dataset.entity);
      });
    });
  }
}

// ----------------------------------------------------------------- person
class HabixPersonCard extends HTMLElement {
  static getConfigElement(){return document.createElement("habix-person-card-editor");}
  static getStubConfig(hass){return{entity:jcStubEntity(hass,["person"],"person.esempio")};}
  constructor(){ super(); this.attachShadow({mode:"open"}); }
  setConfig(config){
    if(!config.entity) throw new Error("entity richiesto");
    this._config = config;
    this._sig = null;
    this._render();
  }
  set hass(hass){ this._hass = hass; this._render(); }
  getCardSize(){ return 1; }
  getGridOptions(){ return {columns:12, min_columns:6, rows:"auto"}; }
  _render(){
    if(!this._config) return;
    const c = this._config;
    const accentStyle = jcAccentStyle(this, c, this._hass);
    const sig = jcSig([c, accentStyle, jcEntitySig(this._hass, c.entity)]);
    if(sig === this._sig) return;
    this._sig = sig;
    const s = this._hass?.states[c.entity];
    const name = c.name || s?.attributes.friendly_name || c.entity;
    const home = s?.state === "home";
    const label = !s ? "—" : home ? "Casa" : s.state === "not_home" ? "Fuori casa" : s.state;
    const pic = c.use_entity_picture !== false && s?.attributes.entity_picture;
    const initials = name.split(/\s+/).map((w) => w[0]).slice(0,2).join("").toUpperCase();
    // Cognome (ultima parola) in span dedicato: se la card è stretta va
    // a capo per tutte le persone affiancate, così restano simmetriche
    // anche quando un nome più corto starebbe su una riga sola.
    const words = String(name).trim().split(/\s+/);
    const nameHtml = words.length > 1
      ? `${jcEsc(words.slice(0,-1).join(" "))} <span class="surname">${jcEsc(words[words.length-1])}</span>`
      : jcEsc(name);
    this.shadowRoot.innerHTML = `<style>${JC_BASE}
      :host{container-type:inline-size}
      @container (max-width:230px){ .surname{display:block} }
      .person{display:flex;align-items:center;gap:12px;padding:12px 16px;cursor:pointer;position:relative}
      .avatar{width:44px;height:44px;border-radius:50%;flex:none;display:grid;place-items:center;
        background:var(--secondary-background-color,#232527);font-weight:700;overflow:hidden;box-sizing:border-box}
      .habix-accent .avatar{border:2px solid #5b4a8a;padding:2px;
        background:#5b4a8a;color:#fff}
      .habix-accent .avatar img{border-radius:50%}
      .habix-accent .badge{background:#7fb0d8;color:#101112}
      .habix-accent.away .badge{background:#5fc4b1}
      .habix-neutra .avatar{border:2px solid var(--habix-person-border-color,#3a3d40);
        padding:2px;background:var(--habix-tile-background,#232527);
        color:var(--habix-tile-icon-color,#d7dade)}
      .habix-neutra .avatar img{border-radius:50%}
      .habix-neutra .badge,.habix-neutra.away .badge{
        background:var(--habix-badge-background,#3a3d40);
        color:var(--habix-badge-color,#f5f5f5)}
      .avatar img{width:100%;height:100%;object-fit:cover}
      .badge{position:absolute;left:44px;top:8px;width:20px;height:20px;border-radius:50%;
        border:2px solid var(--card-background-color,#1b1c1e);box-sizing:border-box;
        display:flex;align-items:center;justify-content:center;color:#111;line-height:0;
        background:${home ? "#6fa8bb" : "#34d399"}}
      .badge ha-icon{--mdc-icon-size:11px;display:flex;align-items:center;justify-content:center;
        width:11px;height:11px;line-height:0;flex:none}
      b{display:block;font-size:16px}
      small{color:var(--secondary-text-color,#a8adb3);display:block;font-size:13px}
    </style>
    <ha-card><div class="person${jcAccentClass(accentStyle)}${home ? "" : " away"}">
      <div class="avatar">${pic ? `<img src="${jcEsc(pic)}" alt="">` : jcEsc(initials)}</div>
      <span class="badge"><ha-icon icon="${home ? "mdi:home-variant" : "mdi:home-minus"}"></ha-icon></span>
      <div><b>${nameHtml}</b><small>${jcEsc(label)}</small></div>
    </div></ha-card>`;
    this.shadowRoot.querySelector(".person").addEventListener("click", () => jcMoreInfo(this, c.entity));
  }
}

// ------------------------------------------------------------------ title
class HabixTitleCard extends HTMLElement {
  static getConfigElement(){return document.createElement("habix-title-card-editor");}
  static getStubConfig(){return{name:"Titolo",subtitle:"Sottotitolo"};}
  constructor(){ super(); this.attachShadow({mode:"open"}); }
  setConfig(config){
    if(!config.name && !config.title) throw new Error("name richiesto");
    this._config = config;
    this._sig = null;
    this._render();
  }
  set hass(hass){ this._hass = hass; this._render(); }
  getCardSize(){ return 1; }
  getGridOptions(){ return {columns:12, min_columns:3, rows:"auto"}; }
  _render(){
    if(!this._config) return;
    const c = this._config;
    const accentStyle = jcAccentStyle(this, c, this._hass);
    const sig = jcSig([c, accentStyle]);
    if(sig === this._sig) return;
    this._sig = sig;
    this.shadowRoot.innerHTML = `<style>
      .t{margin:18px 0 10px 5px;padding:0;background:transparent}
      .t.habix-accent{border-left:3px solid transparent;padding-left:10px;
        border-image:linear-gradient(var(--habix-gradient-start,#1f6f7a),var(--habix-gradient-mid,#2f4f74) 55%,var(--habix-gradient-end,#6b4f9e)) 1}
      .t.habix-neutra{border-left:3px solid var(--habix-title-border-color,#3a3d40);
        padding-left:10px}
      b{display:block;font-size:22px;font-weight:800;color:var(--primary-text-color,#f5f5f5)}
      small{display:block;font-size:1rem;font-weight:700;opacity:.4;color:var(--primary-text-color,#f5f5f5)}
    </style>
    <div class="t${jcAccentClass(accentStyle)}"><b>${jcEsc(c.name || c.title)}</b>${c.subtitle || c.label ? `<small>${jcEsc(c.subtitle || c.label)}</small>` : ""}</div>`;
  }
}

function defineHabixCard(name,cls){try{if(!customElements.get(name))customElements.define(name,cls);}catch(e){}try{const legacy=name.replace(/^habix-/,"jarvis-");if(!customElements.get(legacy))customElements.define(legacy,class extends cls{});}catch(e){}}
defineHabixCard("habix-welcome-card",HabixWelcomeCard);
defineHabixCard("habix-room-card",HabixRoomCard);
defineHabixCard("habix-person-card",HabixPersonCard);
defineHabixCard("habix-title-card",HabixTitleCard);
window.customCards = window.customCards || [];
window.customCards.push(
  {type:"habix-welcome-card", preview:true, name:"Habix Welcome", description:"Saluto, meteo e pulsanti di stato"},
  {type:"habix-room-card", preview:true, name:"Habix Room", description:"Stanza con icona colorata, temperatura e sotto-entità"},
  {type:"habix-person-card", preview:true, name:"Habix Person", description:"Persona con foto e presenza"},
  {type:"habix-title-card", preview:true, name:"Habix Title", description:"Titolo di sezione"},
);
