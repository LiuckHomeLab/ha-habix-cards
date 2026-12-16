// Jarvis Cards — welcome / room / person / title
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
const jcEsc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const jcNum = (v) => typeof v === "number" ? v.toLocaleString("it-IT",{maximumFractionDigits:1}) : v;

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
const JC_BASE = `
  ha-card{background:var(--ha-card-background,var(--card-background-color,#1c1f27));border-radius:24px;
    box-shadow:var(--ha-card-box-shadow,none);color:var(--primary-text-color,#e8eaf0);height:100%}
  .muted{color:var(--secondary-text-color,#9aa3b2)}
`;

// ---------------------------------------------------------------- welcome
class JarvisWelcomeCard extends HTMLElement {
  constructor(){ super(); this.attachShadow({mode:"open"}); }
  setConfig(config){
    if(!config.weather_entity && !config.buttons) throw new Error("weather_entity o buttons richiesti");
    this._config = config;
    this._render();
  }
  set hass(hass){ this._hass = hass; this._render(); }
  getCardSize(){ return 4; }
  getGridOptions(){ return {columns:12, min_columns:6, rows:"auto"}; }
  _greeting(){
    const h = new Date().getHours();
    const g = h < 12 ? "Buongiorno" : h < 18 ? "Buon pomeriggio" : "Buonasera";
    return this._config.name ? `${g}, ${this._config.name}` : g;
  }
  _weather(){
    const s = this._hass?.states[this._config.weather_entity];
    if(!s) return "";
    const map = {"sunny":"Soleggiato","clear-night":"Sereno","partlycloudy":"Parzialmente nuvoloso",
      "cloudy":"Nuvoloso","rainy":"Pioggia","pouring":"Pioggia intensa","snowy":"Neve",
      "snowy-rainy":"Neve e pioggia","fog":"Nebbia","hail":"Grandine","lightning":"Temporale",
      "lightning-rainy":"Temporale","windy":"Ventoso","windy-variant":"Ventoso","exceptional":"Eccezionale"};
    const cond = map[s.state] || s.state;
    const temp = s.attributes.temperature;
    return `${cond}${temp != null ? " · " + jcNum(temp) + " °C" : ""}`;
  }
  _button(b){
    const st = b.state_entity ? this._hass?.states[b.state_entity]?.state : undefined;
    const over = (st && b.state_map && b.state_map[st]) || {};
    const name = over.name || b.name || "";
    const icon = over.icon || b.icon || "mdi:gesture-tap-button";
    const [rgb, fg] = jcColor(over.color || b.color);
    return `<button class="scene" data-entity="${jcEsc(b.entity_id || "")}" style="--rgb:${rgb};--fg:${fg}">
      <span class="ic"><ha-icon icon="${jcEsc(icon)}"></ha-icon></span>
      <span class="nm">${jcEsc(name).replace(/\\n/g,"<br>")}</span></button>`;
  }
  _render(){
    if(!this._config) return;
    const c = this._config;
    const collapsed = c.collapse_entity && this._hass?.states[c.collapse_entity]?.state === "on";
    this.shadowRoot.innerHTML = `<style>${JC_BASE}
      .wrap{padding:18px}
      .hi{font-size:24px;font-weight:700;display:flex;align-items:center;gap:8px}
      .hi .chev{margin-left:auto;cursor:pointer;color:var(--secondary-text-color);transition:.25s;background:none;border:0;padding:4px}
      .hi .chev.closed{transform:rotate(-90deg)}
      .weather{color:var(--secondary-text-color,#9aa3b2);margin:6px 0 16px}
      .scenes{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
      .scene{border:0;cursor:pointer;border-radius:18px;padding:14px 8px;text-align:center;
        background:var(--secondary-background-color,#262a35);color:var(--primary-text-color);
        font:inherit;font-size:13px;font-weight:600}
      .scene .ic{width:46px;height:46px;margin:0 auto 8px;border-radius:50%;display:grid;place-items:center;
        background:rgba(var(--rgb),.18);color:var(--fg)}
      .scene .ic ha-icon{--mdc-icon-size:26px}
      .scene .nm{color:var(--fg);display:block;line-height:1.25;white-space:normal;overflow-wrap:break-word}
    </style>
    <ha-card><div class="wrap">
      <div class="hi">${jcEsc(this._greeting())}
        ${c.collapse_entity ? `<button class="chev ${collapsed ? "closed" : ""}" id="chev"><ha-icon icon="mdi:chevron-down"></ha-icon></button>` : ""}
      </div>
      <div class="weather">${jcEsc(this._weather())}</div>
      ${collapsed ? "" : `<div class="scenes">${(c.buttons || []).map((b) => this._button(b)).join("")}</div>`}
    </div></ha-card>`;
    this.shadowRoot.querySelector("#chev")?.addEventListener("click", () =>
      this._hass?.callService("input_boolean", "toggle", {entity_id: c.collapse_entity}));
    this.shadowRoot.querySelectorAll(".scene").forEach((el, i) => el.addEventListener("click", () => {
      const b = c.buttons[i];
      jcAction(this, this._hass, b.tap_action || {action:"toggle"}, b.entity_id);
    }));
  }
}

// ------------------------------------------------------------------- room
class JarvisRoomCard extends HTMLElement {
  constructor(){ super(); this.attachShadow({mode:"open"}); }
  setConfig(config){
    if(!config.name) throw new Error("name richiesto");
    this._config = config;
    this._render();
  }
  set hass(hass){ this._hass = hass; this._render(); }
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
    const [rgb, fg] = jcColor(sub.color || "yellow");
    const icon = sub.icon || s?.attributes.icon || "mdi:lightbulb";
    return `<button class="sub ${on ? "on" : ""}" data-entity="${jcEsc(sub.entity_id)}"
      style="--rgb:${rgb};--fg:${fg}" title="${jcEsc(s?.attributes.friendly_name || sub.entity_id)}">
      <ha-icon icon="${jcEsc(icon)}"></ha-icon></button>`;
  }
  _render(){
    if(!this._config) return;
    const c = this._config;
    const [rgb, fg] = jcColor(c.color);
    const unavailable = c.entity && this._hass && (!this._hass.states[c.entity] || this._hass.states[c.entity].state === "unavailable");
    this.shadowRoot.innerHTML = `<style>${JC_BASE}
      ha-card{margin:5px;cursor:pointer;position:relative;aspect-ratio:1/1;min-height:132px}
      .room{padding:16px;height:100%;box-sizing:border-box;display:flex;flex-direction:column}
      .ic{width:46px;height:46px;border-radius:50%;display:grid;place-items:center;flex:none;
        background:rgba(${rgb},.18);color:${fg}}
      .ic ha-icon{--mdc-icon-size:26px}
      .spacer{flex:1}
      b{display:block;font-size:18px;color:${fg};white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .temp{color:var(--secondary-text-color,#9aa3b2);font-size:14px;font-weight:700;opacity:.75;margin-top:2px}
      .subs{position:absolute;right:12px;bottom:12px;display:flex;gap:6px}
      .sub{width:30px;height:30px;border-radius:50%;border:0;cursor:pointer;display:grid;place-items:center;
        background:var(--secondary-background-color,#2c303c);color:var(--secondary-text-color,#9aa3b2);padding:0}
      .sub ha-icon{--mdc-icon-size:17px}
      .sub.on{background:rgba(var(--rgb),.22);color:var(--fg)}
      .dot{position:absolute;top:14px;right:14px;width:14px;height:14px;border-radius:50%;
        background:#f44336;border:2px solid var(--card-background-color,#1c1f27)}
    </style>
    <ha-card><div class="room">
      ${unavailable ? '<span class="dot"></span>' : ""}
      <div class="ic"><ha-icon icon="${jcEsc(c.icon || "mdi:sofa-single")}"></ha-icon></div>
      <div class="spacer"></div>
      <b>${jcEsc(c.name)}</b>
      <div class="temp">${jcEsc(this._label())}</div>
      <div class="subs">${(c.sub_entities || []).map((s) => this._sub(s)).join("")}</div>
    </div></ha-card>`;
    this.shadowRoot.querySelector("ha-card").addEventListener("click", () => {
      const action = c.tap_action || (c.navigation_path ? {action:"navigate", navigation_path:c.navigation_path} : null);
      jcAction(this, this._hass, action, c.entity);
    });
    this.shadowRoot.querySelectorAll(".sub").forEach((el) => el.addEventListener("click", (e) => {
      e.stopPropagation();
      jcAction(this, this._hass, {action:"toggle"}, el.dataset.entity);
    }));
  }
}

// ----------------------------------------------------------------- person
class JarvisPersonCard extends HTMLElement {
  constructor(){ super(); this.attachShadow({mode:"open"}); }
  setConfig(config){
    if(!config.entity) throw new Error("entity richiesto");
    this._config = config;
    this._render();
  }
  set hass(hass){ this._hass = hass; this._render(); }
  getCardSize(){ return 1; }
  getGridOptions(){ return {columns:12, min_columns:6, rows:"auto"}; }
  _render(){
    if(!this._config) return;
    const c = this._config;
    const s = this._hass?.states[c.entity];
    const name = c.name || s?.attributes.friendly_name || c.entity;
    const home = s?.state === "home";
    const label = !s ? "—" : home ? "Casa" : s.state === "not_home" ? "Fuori casa" : s.state;
    const pic = c.use_entity_picture !== false && s?.attributes.entity_picture;
    const initials = name.split(/\s+/).map((w) => w[0]).slice(0,2).join("").toUpperCase();
    this.shadowRoot.innerHTML = `<style>${JC_BASE}
      .person{display:flex;align-items:center;gap:12px;padding:12px 16px;cursor:pointer;position:relative}
      .avatar{width:44px;height:44px;border-radius:50%;flex:none;display:grid;place-items:center;
        background:var(--secondary-background-color,#39404f);font-weight:700;overflow:hidden}
      .avatar img{width:100%;height:100%;object-fit:cover}
      .badge{position:absolute;left:44px;top:8px;width:16px;height:16px;border-radius:50%;
        border:2px solid var(--card-background-color,#1c1f27);display:grid;place-items:center;color:#111318;
        background:${home ? "#42a5f5" : "#66bb6a"}}
      .badge ha-icon{--mdc-icon-size:10px}
      b{display:block;font-size:16px}
      small{color:var(--secondary-text-color,#9aa3b2);display:block;font-size:13px}
    </style>
    <ha-card><div class="person">
      <div class="avatar">${pic ? `<img src="${jcEsc(pic)}" alt="">` : jcEsc(initials)}</div>
      <span class="badge"><ha-icon icon="${home ? "mdi:home-variant" : "mdi:home-minus"}"></ha-icon></span>
      <div><b>${jcEsc(name)}</b><small>${jcEsc(label)}</small></div>
    </div></ha-card>`;
    this.shadowRoot.querySelector(".person").addEventListener("click", () => jcMoreInfo(this, c.entity));
  }
}

// ------------------------------------------------------------------ title
class JarvisTitleCard extends HTMLElement {
  constructor(){ super(); this.attachShadow({mode:"open"}); }
  setConfig(config){
    if(!config.name && !config.title) throw new Error("name richiesto");
    this._config = config;
    this._render();
  }
  set hass(hass){ this._hass = hass; }
  getCardSize(){ return 1; }
  getGridOptions(){ return {columns:12, min_columns:3, rows:"auto"}; }
  _render(){
    const c = this._config;
    this.shadowRoot.innerHTML = `<style>
      .t{margin:6px 0 0 18px;padding:6px;background:transparent}
      b{display:block;font-size:1.5rem;font-weight:700;color:var(--primary-text-color,#e8eaf0)}
      small{display:block;font-size:1rem;font-weight:700;opacity:.4;color:var(--primary-text-color,#e8eaf0)}
    </style>
    <div class="t"><b>${jcEsc(c.name || c.title)}</b>${c.subtitle || c.label ? `<small>${jcEsc(c.subtitle || c.label)}</small>` : ""}</div>`;
  }
}

customElements.define("jarvis-welcome-card", JarvisWelcomeCard);
customElements.define("jarvis-room-card", JarvisRoomCard);
customElements.define("jarvis-person-card", JarvisPersonCard);
customElements.define("jarvis-title-card", JarvisTitleCard);
window.customCards = window.customCards || [];
window.customCards.push(
  {type:"jarvis-welcome-card", name:"Jarvis Welcome", description:"Saluto, meteo e pulsanti di stato"},
  {type:"jarvis-room-card", name:"Jarvis Room", description:"Stanza con icona colorata, temperatura e sotto-entità"},
  {type:"jarvis-person-card", name:"Jarvis Person", description:"Persona con foto e presenza"},
  {type:"jarvis-title-card", name:"Jarvis Title", description:"Titolo di sezione"},
);
