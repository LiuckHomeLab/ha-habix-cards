// Jarvis Cards — editor visivi (getConfigElement) per le card principali.
// Usano ha-form di Home Assistant quando disponibile (selettori entità/icona
// nativi, anteprima Lovelace a lato dell'editor); in fallback campi semplici.
// Le chiavi non gestite dall'editor (cards figlie, state_map, tap_action,
// notify_services, entities...) vengono preservate intatte: l'editor non
// deve mai perdere configurazione YAML esistente.
const JEBase = typeof HTMLElement !== "undefined" ? HTMLElement : class {};
const jeEsc = s => String(s ?? "").replace(/[&<>"']/g,
  c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const JE_SCHEMAS = {
  shopping: {
    note: "La notifica «Inizia spesa» resta senza destinatari di default: " +
      "imposta qui il servizio (es. notify.famiglia) oppure lascialo vuoto. " +
      "notify_services (più servizi) si imposta solo da YAML ed è preservato.",
    fields: [
      { name: "entity", label: "Lista (entità todo)", required: true,
        selector: { entity: { domain: "todo" } } },
      { name: "title", label: "Titolo (vuoto = nome della lista)",
        selector: { text: {} } },
      { name: "show_completed", label: "Mostra «Ultimi acquisti»", default: true,
        selector: { boolean: {} } },
      { name: "notify_service", label: "Servizio notifica «Inizia spesa» (vuoto = nessuno)",
        selector: { text: {} } },
      { name: "notify_url", label: "URL apertura al tocco della notifica",
        selector: { text: {} } },
    ],
  },
  alarm: {
    note: "Tocco corto sulla card = tastierino codice, pressione lunga = " +
      "dettaglio. La card resta invisibile a chi non può armare né " +
      "disarmare (permessi esposti dall'entità, verifica lato server): " +
      "anche l'anteprima può quindi risultare vuota per utenti non " +
      "autorizzati. Linee, guasti ed eventi si scoprono da soli; compila " +
      "le liste solo per forzarli.",
    fields: [
      { name: "entity", label: "Allarme", required: true,
        selector: { entity: { domain: "alarm_control_panel" } } },
      { name: "name", label: "Nome (vuoto = nome entità)", selector: { text: {} } },
      { name: "show_detail", label: "Dettaglio con pressione lunga (partizioni, linee, guasti, eventi)",
        default: true, selector: { boolean: {} } },
      { name: "events_entity", label: "Sensore eventi recenti (vuoto = automatico)",
        selector: { entity: { domain: "sensor" } } },
      { name: "line_entities", label: "Sensori linea (vuoto = automatici)",
        selector: { entity: { domain: "binary_sensor", multiple: true } } },
      { name: "fault_entities", label: "Sensori guasto (vuoto = automatici)",
        selector: { entity: { domain: "binary_sensor", multiple: true } } },
    ],
  },
  light: {
    note: "La modale colori si apre con pressione lunga solo se la luce " +
      "prevede colori; senza colori la tile resta solo on/off.",
    fields: [
      { name: "entity", label: "Luce o interruttore", required: true,
        selector: { entity: { domain: ["light", "switch"] } } },
      { name: "name", label: "Nome (vuoto = nome entità)", selector: { text: {} } },
      { name: "icon", label: "Icona", selector: { icon: {} } },
      { name: "modal_only", label: "Solo modale (tile nascosta)", default: false,
        selector: { boolean: {} } },
    ],
  },
  status: {
    note: "state_map, entities (stato aggregato) e tap_action si impostano " +
      "da YAML e vengono preservati. Nei testi funzionano i segnaposto " +
      "{state}, {value}, {unit}, {attribute:nome}, {last_changed}.",
    fields: [
      { name: "entity", label: "Entità", selector: { entity: {} } },
      { name: "name", label: "Nome", selector: { text: {} } },
      { name: "icon", label: "Icona", selector: { icon: {} } },
      { name: "label", label: "Etichetta pill di stato", selector: { text: {} } },
      { name: "subtitle", label: "Sottotitolo", selector: { text: {} } },
      { name: "layout", label: "Layout", default: "horizontal",
        selector: { select: { mode: "dropdown", options: [
          { value: "horizontal", label: "Orizzontale" },
          { value: "vertical", label: "Verticale (pulsante azione)" } ] } } },
      { name: "display", label: "Mostra", default: "state",
        selector: { select: { mode: "dropdown", options: [
          { value: "state", label: "Stato parlante" },
          { value: "value", label: "Valore grande" } ] } } },
      { name: "unit", label: "Unità (vuoto = unità entità)", selector: { text: {} } },
      { name: "decimals", label: "Decimali valore",
        selector: { number: { min: 0, max: 4, step: 1, mode: "box" } } },
      { name: "color", label: "Colore (amber, green, red, blue, purple, grey…)",
        selector: { text: {} } },
      { name: "tone", label: "Tono automatico", default: "",
        selector: { select: { mode: "dropdown", options: [
          { value: "", label: "Automatico dallo stato" },
          { value: "ok", label: "Ok (verde)" },
          { value: "warn", label: "Attenzione (ambra)" },
          { value: "alarm", label: "Allarme (rosso)" },
          { value: "neutral", label: "Neutro" } ] } } },
      { name: "hide_pill", label: "Nascondi pill di stato", default: false,
        selector: { boolean: {} } },
    ],
  },
  grid: {
    note: "Le card figlie (cards) si aggiungono/modificano da YAML o " +
      "spostandole nell'editor Lovelace: qui regoli solo la griglia, le " +
      "figlie esistenti sono preservate. Aree nominate (areas) da YAML.",
    fields: [
      { name: "columns", label: "Colonne PC", default: 1,
        selector: { number: { min: 1, max: 12, step: 1, mode: "box" } } },
      { name: "tablet_columns", label: "Colonne tablet (vuoto = PC)",
        selector: { number: { min: 1, max: 12, step: 1, mode: "box" } } },
      { name: "mobile_columns", label: "Colonne telefono (vuoto = PC)",
        selector: { number: { min: 1, max: 6, step: 1, mode: "box" } } },
      { name: "min_column_width", label: "Larghezza minima colonna px (auto-fill)",
        selector: { number: { min: 0, max: 1200, step: 10, mode: "box" } } },
      { name: "gap", label: "Spazio tra card (px o es. 10px)", selector: { text: {} } },
      { name: "breakpoint", label: "Breakpoint telefono px", default: 800,
        selector: { number: { min: 320, max: 1600, step: 10, mode: "box" } } },
      { name: "tablet_breakpoint", label: "Breakpoint tablet px", default: 1500,
        selector: { number: { min: 640, max: 2400, step: 10, mode: "box" } } },
      { name: "align_items", label: "Allineamento verticale", default: "stretch",
        selector: { select: { mode: "dropdown", options: [
          { value: "stretch", label: "Estendi" },
          { value: "start", label: "In alto" },
          { value: "center", label: "Centro" },
          { value: "end", label: "In basso" } ] } } },
      { name: "margin", label: "Margine contenitore (vuoto = default Layout Card)",
        selector: { text: {} } },
      { name: "padding", label: "Padding contenitore", selector: { text: {} } },
      { name: "card_margin", label: "Margine card", selector: { text: {} } },
    ],
  },
};

// Pulizia config in uscita: preserva le chiavi non gestite, rimuove vuoti e
// valori uguali al default (il false esplicito resta se il default è true).
function jeCleanConfig(schemaKey, config) {
  const schema = JE_SCHEMAS[schemaKey];
  const out = { ...(config || {}) };
  for (const field of schema.fields) {
    let value = out[field.name];
    if (value === "" || value === null || value === undefined ||
        (Array.isArray(value) && !value.length)) {
      delete out[field.name];
      continue;
    }
    if (field.selector?.number && value !== undefined) value = Number(value);
    if (field.selector?.entity?.multiple && typeof value === "string")
      value = value.split(",").map(v => v.trim()).filter(Boolean);
    if (field.default !== undefined && value === field.default) {
      delete out[field.name];
      continue;
    }
    out[field.name] = value;
  }
  return out;
}

function jeEditorData(schemaKey, config) {
  const data = { ...(config || {}) };
  for (const field of JE_SCHEMAS[schemaKey].fields)
    if (data[field.name] === undefined && field.default !== undefined)
      data[field.name] = field.default;
  return data;
}

class JarvisCardEditor extends JEBase {
  constructor() {
    super();
    if (this.attachShadow) this.attachShadow({ mode: "open" });
    this._config = {};
  }
  setConfig(config) {
    this._config = { ...(config || {}) };
    this._render();
  }
  set hass(hass) {
    this._hass = hass;
    const form = this.shadowRoot?.querySelector("ha-form");
    if (form) form.hass = hass;
  }
  _emit(data) {
    const config = jeCleanConfig(this._schemaKey, { ...this._config, ...data });
    this._config = config;
    this.dispatchEvent(new CustomEvent("config-changed", {
      detail: { config }, bubbles: true, composed: true,
    }));
  }
  _render() {
    if (!this.shadowRoot) return;
    const schema = JE_SCHEMAS[this._schemaKey];
    this.shadowRoot.innerHTML = `<style>
      :host{display:block;box-sizing:border-box}
      .note{border-left:3px solid #ffb340;background:rgba(255,179,64,.10);
        border-radius:0 14px 14px 0;padding:10px 12px;margin:0 0 14px;
        font-size:13px;line-height:1.45;color:var(--primary-text-color,#e8eaf0)}
      .field{margin:0 0 12px}
      .field label{display:block;font-size:13px;font-weight:600;margin:0 0 5px;
        color:var(--primary-text-color,#e8eaf0)}
      .field input[type=text],.field input[type=number],.field select{
        width:100%;box-sizing:border-box;border:1px solid var(--divider-color,#3a3f4a);
        border-radius:12px;padding:10px 12px;font:inherit;font-size:14px;
        background:var(--secondary-background-color,#24272f);
        color:var(--primary-text-color,#e8eaf0)}
      .field.check{display:flex;align-items:center;gap:10px}
      .field.check label{margin:0}
      .field.check input{width:20px;height:20px;accent-color:#ffb340;flex:none}
    </style><p class="note">${jeEsc(schema.note)}</p><div id="form"></div>`;
    const host = this.shadowRoot.querySelector("#form");
    const data = jeEditorData(this._schemaKey, this._config);
    if (typeof customElements !== "undefined" && customElements.get("ha-form")) {
      const form = document.createElement("ha-form");
      form.hass = this._hass;
      form.data = data;
      form.schema = schema.fields;
      form.computeLabel = field => field.label || field.name;
      form.addEventListener("value-changed", ev => this._emit(ev.detail.value));
      host.appendChild(form);
      return;
    }
    // Fallback senza ha-form: campi semplici, stessa pulizia in uscita.
    host.innerHTML = schema.fields.map(field => {
      const value = data[field.name];
      if (field.selector?.boolean)
        return `<div class="field check"><input type="checkbox" data-name="${field.name}"
          ${value ? "checked" : ""}><label>${jeEsc(field.label)}</label></div>`;
      if (field.selector?.select)
        return `<div class="field"><label>${jeEsc(field.label)}</label>
          <select data-name="${field.name}">${field.selector.select.options.map(o =>
            `<option value="${jeEsc(o.value)}" ${String(value ?? "") === o.value ? "selected" : ""}>${jeEsc(o.label)}</option>`).join("")}</select></div>`;
      const type = field.selector?.number ? "number" : "text";
      const shown = Array.isArray(value) ? value.join(", ") : (value ?? "");
      return `<div class="field"><label>${jeEsc(field.label)}</label>
        <input type="${type}" data-name="${field.name}" value="${jeEsc(shown)}"></div>`;
    }).join("");
    host.querySelectorAll("[data-name]").forEach(el =>
      el.addEventListener("change", () => {
        const next = { ...data };
        host.querySelectorAll("[data-name]").forEach(input => {
          next[input.dataset.name] = input.type === "checkbox" ? input.checked
            : input.type === "number" && input.value !== "" ? Number(input.value)
            : input.value;
        });
        this._emit(next);
      }));
    if (typeof customElements !== "undefined" && customElements.whenDefined)
      customElements.whenDefined("ha-form").then(() => {
        if (this.isConnected) this._render();
      }).catch(() => {});
  }
}

const JE_EDITORS = {
  "jarvis-shopping-card-editor": "shopping",
  "jarvis-alarm-card-editor": "alarm",
  "jarvis-alarm-detail-card-editor": "alarm",
  "jarvis-light-card-editor": "light",
  "jarvis-status-card-editor": "status",
  "jarvis-grid-card-editor": "grid",
};
for (const [tag, schemaKey] of Object.entries(JE_EDITORS)) {
  class Editor extends JarvisCardEditor {
    constructor() { super(); this._schemaKey = schemaKey; }
  }
  try {
    if (typeof customElements !== "undefined" && !customElements.get(tag))
      customElements.define(tag, Editor);
  } catch (e) { /* già registrato da un'altra copia del file */ }
}

// Esposto per i test fuori da HA (pulizia config preserva le chiavi YAML).
globalThis.JarvisCardEditors = { schemas: JE_SCHEMAS, cleanConfig: jeCleanConfig };
