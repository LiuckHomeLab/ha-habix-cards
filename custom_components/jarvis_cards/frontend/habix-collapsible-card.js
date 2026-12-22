class HabixCollapsibleCard extends HTMLElement {
  static getConfigElement(){return document.createElement("habix-collapsible-card-editor");}
  static getStubConfig(){return{title:"Sezione",icon:"mdi:folder",cards:[
    {type:"markdown",content:"**Contenuto**"}]};}
  setConfig(config){
    if(!config.title) throw new Error("title richiesto");
    this._config={expanded:false,desktop_expanded:true,breakpoint:900,...config};
    this._id=config.id||config.title;
    const saved=localStorage.getItem("habix-collapsible:"+this._id)??localStorage.getItem("jarvis-collapsible:"+this._id);
    this._open=saved!==null?saved==="1":!!config.expanded;
    this._built=false;
    this._setupMediaQuery();
    this._renderShell();
  }
  set hass(hass){ this._hass=hass; if(this._cards) this._cards.forEach(c=>c.hass=hass); this._updateSummary(); }
  getCardSize(){ return this._effectiveOpen()?6:1; }
  getGridOptions(){ return {columns:12,min_columns:6,rows:"auto"}; }
  // Desktop (larghezza >= breakpoint): sempre espansa, niente accordion.
  // Mobile: collassabile, una aperta alla volta per group, stato ricordato.
  _isDesktop(){ return !!(this._config?.desktop_expanded && this._mql?.matches); }
  _effectiveOpen(){ return this._isDesktop() || this._open; }
  _setupMediaQuery(){
    const bp=Number(this._config.breakpoint)||900;
    if(this._mql && this._bp===bp) return;
    if(this._mql && this._mqlListener) this._mql.removeEventListener("change",this._mqlListener);
    this._bp=bp;
    this._mql=window.matchMedia(`(min-width: ${bp}px)`);
    this._mqlListener=()=>this._apply();
    this._mql.addEventListener("change",this._mqlListener);
  }
  _summary(){
    const c=this._config, h=this._hass; if(!h) return c.summary||"";
    if(c.summary_entities?.length){ const on=c.summary_entities.filter(e=>["on","heat","cool","running"].includes(h.states[e]?.state)).length; const un=c.summary_entities.filter(e=>!h.states[e]||h.states[e].state==="unavailable").length; return `${on} accese`+(un?` · ${un} non disponibile`:""); }
    if(c.summary_entity){ const s=h.states[c.summary_entity]; if(!s) return "—"; let v=c.summary_attribute?s.attributes[c.summary_attribute]:s.state; if(v===undefined||v===null) v=s.state; if(typeof v==="number") v=v.toLocaleString("it-IT",{maximumFractionDigits:1}); const map={off:"Spento",on:"Acceso",heat:"Caldo",cool:"Freddo",running:"In funzione",finished:"Finito",idle:"In attesa",unavailable:"Non disponibile"}; v=map[v]||v; return (c.summary_prefix||"")+v+(c.summary_suffix||""); }
    return c.summary||"";
  }
  _updateSummary(){ const el=this.querySelector(".summary"); if(el) el.textContent=this._summary(); }
  async _buildCards(){
    if(this._built) return; this._built=true;
    const helpers=await window.loadCardHelpers();
    this._cards=(this._config.cards||[]).map(cfg=>helpers.createCardElement(cfg));
    const body=this.querySelector(".body"); body.innerHTML="";
    this._cards.forEach(c=>{ c.hass=this._hass; body.appendChild(c); });
  }
  _toggle(){
    if(this._isDesktop()) return; // su PC non si collassa, stato mobile intatto
    this._open=!this._open;
    localStorage.setItem("habix-collapsible:"+this._id,this._open?"1":"0");
    if(this._open&&this._config.group) window.dispatchEvent(new CustomEvent("habix-collapsible-open",{detail:{group:this._config.group,id:this._id}}));
    this._apply();
  }
  _apply(){
    const sec=this.querySelector(".sec"); if(!sec)return;
    sec.classList.toggle("open",this._effectiveOpen());
    sec.classList.toggle("desktop",this._isDesktop());
    if(this._effectiveOpen()) this._buildCards();
  }
  connectedCallback(){
    this._listener=(e)=>{ if(this._isDesktop()) return; if(this._config?.group&&e.detail.group===this._config.group&&e.detail.id!==this._id&&this._open){ this._open=false; localStorage.setItem("habix-collapsible:"+this._id,"0"); this._apply(); } };
    window.addEventListener("habix-collapsible-open",this._listener);
    if(this._config){ this._setupMediaQuery(); this._apply(); }
  }
  disconnectedCallback(){
    window.removeEventListener("habix-collapsible-open",this._listener);
    if(this._mql && this._mqlListener) this._mql.removeEventListener("change",this._mqlListener);
    this._mql=null; this._bp=null;
  }
  _renderShell(){
    if(!this._config) return;
    this.innerHTML=`<style>
      .sec{background:var(--ha-card-background,var(--card-background-color,#1b1c1e));border:1px solid var(--divider-color,rgba(255,255,255,.09));border-radius:18px;overflow:hidden}
      .head{display:flex;align-items:center;gap:12px;padding:16px;cursor:pointer;user-select:none}
      .ico{width:40px;height:40px;border-radius:50%;background:var(--secondary-background-color,#232527);display:grid;place-items:center;flex:none}
      .t{flex:1;min-width:0}.t b{display:block;font-size:16px}.summary{color:var(--secondary-text-color,#a8adb3);font-size:13px}
      .chev{color:var(--secondary-text-color);transition:.25s}.sec.open .chev{transform:rotate(180deg)}
      .body{display:none;padding:0 12px 12px;flex-direction:column;gap:8px}.sec.open .body{display:flex}
      .sec.desktop .head{cursor:default}
      .sec.desktop .chev{display:none}
    </style>
    <div class="sec"><div class="head"><div class="ico"><ha-icon icon="${this._config.icon||"mdi:folder"}"></ha-icon></div>
    <div class="t"><b>${this._config.title}</b><span class="summary"></span></div>
    <ha-icon class="chev" icon="mdi:chevron-down"></ha-icon></div><div class="body"></div></div>`;
    this.querySelector(".head").addEventListener("click",()=>this._toggle());
    this._apply(); this._updateSummary();
  }
}
function defineHabixCard(name,cls){try{if(!customElements.get(name))customElements.define(name,cls);}catch(e){}try{const legacy=name.replace(/^habix-/,"jarvis-");if(!customElements.get(legacy))customElements.define(legacy,class extends cls{});}catch(e){}}
defineHabixCard("habix-collapsible-card",HabixCollapsibleCard);
window.customCards=window.customCards||[];
window.customCards.push({type:"habix-collapsible-card",preview:true,name:"Habix Collapsible",description:"Sezione collassabile su mobile, sempre espansa su desktop"});
