// Habix Cards — editor visivi (getConfigElement) per TUTTE le card.
// Usano ha-form di Home Assistant quando disponibile (selettori entità/icona
// nativi, anteprima Lovelace a lato dell'editor); in fallback campi semplici.
// Le chiavi non gestite dall'editor (cards figlie, state_map, tap_action,
// entities, buttons, chips, tabs...) vengono preservate
// intatte: l'editor non deve mai perdere configurazione YAML esistente.
// Ogni editor ha anche copia/incolla configurazione (JSON completo,
// chiavi complesse incluse) e annulla/ripeti modifica (undo/redo locale
// all'editor: non tocca lo storico Lovelace).
const JEBase = typeof HTMLElement !== "undefined" ? HTMLElement : class {};
const jeEsc = s => String(s ?? "").replace(/[&<>"']/g,
  c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const JE_SCHEMAS = {
  alarm: {
    cardType: "custom:habix-alarm-card",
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
      { name: "accent_style", label: "Stile accenti", default: "classic",
        selector: { select: { mode: "dropdown", options: [
          { value: "classic", label: "Classico" },
          { value: "habix", label: "Habix B (cerchi pieni sobri)" } ] } } },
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
    cardType: "custom:habix-light-card",
    note: "La modale colori si apre con pressione lunga solo se la luce " +
      "prevede colori; senza colori la tile resta solo on/off.",
    fields: [
      { name: "entity", label: "Luce o interruttore", required: true,
        selector: { entity: { domain: ["light", "switch"] } } },
      { name: "name", label: "Nome (vuoto = nome entità)", selector: { text: {} } },
      { name: "icon", label: "Icona", selector: { icon: {} } },
      { name: "modal_only", label: "Solo modale (tile nascosta)", default: false,
        selector: { boolean: {} } },
      { name: "invert_color_temp", label: "Temperatura invertita (calda/fredda scambiate)",
        default: false, selector: { boolean: {} } },
    ],
  },
  status: {
    cardType: "custom:habix-status-card",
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
    cardType: "custom:habix-grid-card",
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
        selector: { number: { min: 320, max: 2400, step: 10, mode: "box" } } },
      { name: "container_breakpoints",
        label: "Breakpoint sulla larghezza della card (non della finestra)",
        default: false, selector: { boolean: {} } },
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
  collapsible: {
    cardType: "custom:habix-collapsible-card",
    note: "Le card figlie (cards) si gestiscono da YAML o spostandole " +
      "nell'editor Lovelace: qui regoli la sezione, le figlie sono preservate.",
    fields: [
      { name: "title", label: "Titolo", required: true, selector: { text: {} } },
      { name: "icon", label: "Icona", selector: { icon: {} } },
      { name: "id", label: "Id (stato aperto ricordato sul dispositivo)",
        selector: { text: {} } },
      { name: "group", label: "Gruppo accordion (una aperta alla volta)",
        selector: { text: {} } },
      { name: "expanded", label: "Aperta di partenza su mobile",
        default: false, selector: { boolean: {} } },
      { name: "desktop_expanded", label: "Su PC sempre espansa",
        default: true, selector: { boolean: {} } },
      { name: "breakpoint", label: "Breakpoint PC px", default: 900,
        selector: { number: { min: 320, max: 2400, step: 10, mode: "box" } } },
      { name: "summary", label: "Riassunto in testata (testo)",
        selector: { text: {} } },
      { name: "summary_entity", label: "Entità riassunto",
        selector: { entity: {} } },
      { name: "summary_attribute", label: "Attributo riassunto",
        selector: { text: {} } },
      { name: "summary_prefix", label: "Prefisso riassunto",
        selector: { text: {} } },
      { name: "summary_suffix", label: "Suffisso riassunto (es. °C)",
        selector: { text: {} } },
      { name: "summary_entities", label: "Entità contate nel riassunto (accese)",
        selector: { entity: { multiple: true } } },
    ],
  },
  welcome: {
    cardType: "custom:habix-welcome-card",
    note: "I pulsanti di stato (buttons, con state_map/badge/tap_action) " +
      "si impostano da YAML e sono preservati; copia/incolla qui sopra " +
      "sposta l'intera configurazione, pulsanti inclusi.",
    fields: [
      { name: "name", label: "Nome nel saluto (vuoto = automatico)",
        selector: { text: {} } },
      { name: "weather_entity", label: "Entità meteo",
        selector: { entity: { domain: "weather" } } },
      { name: "weather_place", label: "Etichetta luogo meteo",
        selector: { text: {} } },
      { name: "weather_detail", label: "Dettaglio meteo al tocco",
        default: true, selector: { boolean: {} } },
      { name: "accent_style", label: "Stile accenti", default: "classic",
        selector: { select: { mode: "dropdown", options: [
          { value: "classic", label: "Classico" },
          { value: "habix", label: "Habix B (cerchi pieni sobri)" } ] } } },
      { name: "collapse_entity",
        label: "Interruttore che nasconde i pulsanti (opzionale)",
        selector: { entity: { domain: ["input_boolean", "switch", "binary_sensor"] } } },
    ],
  },
  room: {
    cardType: "custom:habix-room-card",
    note: "Sotto-entità (sub_entities) e tap_action si impostano da YAML " +
      "e sono preservati. Senza percorso di navigazione il tocco non naviga.",
    fields: [
      { name: "name", label: "Nome stanza", required: true,
        selector: { text: {} } },
      { name: "label", label: "Etichetta (vuoto = nome)", selector: { text: {} } },
      { name: "icon", label: "Icona", selector: { icon: {} } },
      { name: "color", label: "Colore (red, yellow, blue, purple, green, pink, grey)",
        selector: { text: {} } },
      { name: "entity", label: "Entità temperatura (clima/meteo/sensore)",
        selector: { entity: {} } },
      { name: "navigation_path", label: "Percorso al tocco (es. /stanze-cucina/0)",
        selector: { text: {} } },
      { name: "accent_style", label: "Stile accenti", default: "classic",
        selector: { select: { mode: "dropdown", options: [
          { value: "classic", label: "Classico" },
          { value: "habix", label: "Habix B (cerchi pieni sobri)" } ] } } },
    ],
  },
  person: {
    cardType: "custom:habix-person-card",
    note: "Tocco = dettaglio entità. La foto viene dall'entità persona.",
    fields: [
      { name: "entity", label: "Persona", required: true,
        selector: { entity: { domain: ["person", "device_tracker"] } } },
      { name: "name", label: "Nome (vuoto = nome entità)", selector: { text: {} } },
      { name: "use_entity_picture", label: "Usa foto entità (altrimenti iniziali)",
        default: true, selector: { boolean: {} } },
      { name: "accent_style", label: "Stile accenti", default: "classic",
        selector: { select: { mode: "dropdown", options: [
          { value: "classic", label: "Classico" },
          { value: "habix", label: "Habix B (cerchi pieni sobri)" } ] } } },
    ],
  },
  title: {
    cardType: "custom:habix-title-card",
    note: "Titolo di sezione trasparente.",
    fields: [
      { name: "name", label: "Titolo", required: true, selector: { text: {} } },
      { name: "subtitle", label: "Sottotitolo", selector: { text: {} } },
      { name: "accent_style", label: "Stile accenti", default: "classic",
        selector: { select: { mode: "dropdown", options: [
          { value: "classic", label: "Classico" },
          { value: "habix", label: "Habix B (cerchi pieni sobri)" } ] } } },
    ],
  },
  camera: {
    cardType: "custom:habix-camera-card",
    note: "Snapshot statico, tocco = live ingrandita (fullscreen su mobile, modale su PC). I chip batteria/movimento/" +
      "rilevamento compaiono solo se configuri le entità. tap_action da " +
      "YAML, preservato.",
    fields: [
      { name: "entity", label: "Telecamera (live)", required: true,
        selector: { entity: { domain: "camera" } } },
      { name: "snapshot_entity", label: "Telecamera snapshot (vuoto = live)",
        selector: { entity: { domain: "camera" } } },
      { name: "name", label: "Nome (vuoto = nome entità)", selector: { text: {} } },
      { name: "fullscreen", label: "Live ingrandita al tocco (fullscreen mobile, modale PC)",
        default: true, selector: { boolean: {} } },
      { name: "battery_entity", label: "Chip batteria (% , binario o tensione)",
        selector: { entity: {} } },
      { name: "battery_voltage_entity", label: "Sensore tensione batteria (volt)",
        selector: { entity: { domain: "sensor" } } },
      { name: "motion_entity", label: "Chip movimento",
        selector: { entity: { domain: "binary_sensor" } } },
      { name: "detection_entity", label: "Chip rilevamento attivo",
        selector: { entity: { domain: "binary_sensor" } } },
    ],
  },
  preset: {
    cardType: "custom:habix-preset-chips",
    note: "Le opzioni personalizzate (options con value/label/icon/danger) " +
      "si impostano da YAML e sono preservate; senza, usa le opzioni " +
      "dell'entità con icone italiane di default.",
    fields: [
      { name: "entity", label: "Entità preset (select/clima)", required: true,
        selector: { entity: { domain: ["select", "input_select", "climate"] } } },
      { name: "name", label: "Nome (vuoto = nome entità)", selector: { text: {} } },
      { name: "icon", label: "Icona testata", selector: { icon: {} } },
      { name: "subtitle", label: "Sottotitolo", selector: { text: {} } },
      { name: "color", label: "Colore attivo", selector: { text: {} } },
      { name: "columns", label: "Colonne preset",
        selector: { number: { min: 1, max: 8, step: 1, mode: "box" } } },
      { name: "hide_header", label: "Nascondi icona/titolo",
        default: false, selector: { boolean: {} } },
      { name: "divider", label: "Linea di divisione sotto i preset",
        default: false, selector: { boolean: {} } },
    ],
  },
  chips: {
    cardType: "custom:habix-chips-card",
    note: "L'elenco chip (chips, con state_map/tap_action per chip) si " +
      "imposta da YAML ed è preservato; qui regoli l'allineamento. " +
      "Copia/incolla sposta l'intera configurazione, chip incluse.",
    fields: [
      { name: "alignment", label: "Allineamento", default: "start",
        selector: { select: { mode: "dropdown", options: [
          { value: "start", label: "Sinistra" },
          { value: "center", label: "Centro" },
          { value: "end", label: "Destra" } ] } } },
    ],
  },
  tabs: {
    cardType: "custom:habix-tabs-card",
    note: "Le tab e le loro card (tabs) si impostano da YAML e sono " +
      "preservate; qui regoli id e tab iniziale. La tab attiva è " +
      "ricordata per dispositivo.",
    fields: [
      { name: "id", label: "Id (tab ricordata sul dispositivo)",
        selector: { text: {} } },
      { name: "active", label: "Tab iniziale (0 = prima)", default: 0,
        selector: { number: { min: 0, max: 20, step: 1, mode: "box" } } },
    ],
  },
  cover: {
    cardType: "custom:habix-cover-card",
    note: "Senza entità gruppo, i comandi di gruppo vanno a tutte " +
      "le cover selezionate. Tipo, nomi e icone per singola cover si " +
      "impostano da YAML con oggetti in entities (cover_type: awning o " +
      "shutter) e vengono preservati finché non modifichi l'elenco dal " +
      "selettore. Automatico riconosce tapparelle da device_class " +
      "shutter/blind; altrimenti mostra la tenda da sole.",
    fields: [
      { name: "title", label: "Titolo", default: "Tende",
        selector: { text: {} } },
      { name: "icon", label: "Icona", selector: { icon: {} } },
      { name: "cover_type", label: "Tipo illustrazione", default: "auto",
        selector: { select: { mode: "dropdown", options: [
          { value: "auto", label: "Automatico" },
          { value: "awning", label: "Tenda da sole" },
          { value: "shutter", label: "Tapparella" } ] } } },
      { name: "entities", label: "Cover", required: true,
        selector: { entity: { domain: "cover", multiple: true } } },
      { name: "group_entity", label: "Entità gruppo (vuoto = tutte le cover)",
        selector: { entity: { domain: "cover" } } },
      { name: "group_name", label: "Nome gruppo", default: "Tutte le tende",
        selector: { text: {} } },
      { name: "show_group", label: "Mostra comando gruppo", default: true,
        selector: { boolean: {} } },
      { name: "show_estimated_note",
        label: "Nota posizione stimata (es. Somfy RTS)", default: false,
        selector: { boolean: {} } },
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

// --- Copia/incolla + annulla modifica: logica pura, testabile ----------
// Copia: JSON completo della configurazione (type incluso se presente).
// Incolla: accetta solo un oggetto JSON; se dichiara un type diverso da
// quello della card in modifica viene rifiutato senza toccare nulla.
function jeSerializeConfig(config) {
  return JSON.stringify(config || {}, null, 2);
}
function jeParsePastedConfig(text, expectedType) {
  let parsed;
  try { parsed = JSON.parse(String(text || "").trim()); }
  catch (e) { return { ok: false, error: "Testo incollato non è JSON valido." }; }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
    return { ok: false, error: "La configurazione deve essere un oggetto JSON." };
  if (parsed.type && expectedType && parsed.type !== expectedType) {
    // Alias legacy Jarvis <-> Habix della stessa card: accettato e
    // normalizzato al type atteso (migrazione senza perdere config).
    const legacy = expectedType.replace("custom:habix-", "custom:jarvis-");
    const modern = expectedType.replace("custom:jarvis-", "custom:habix-");
    if (parsed.type === legacy || parsed.type === modern)
      parsed = { ...parsed, type: expectedType };
    else
      return { ok: false,
        error: `Configurazione di un'altra card (${parsed.type}): non applicata.` };
  }
  return { ok: true, config: parsed };
}
const jeSameConfig = (a, b) =>
  JSON.stringify(a || {}) === JSON.stringify(b || {});

// Storico undo/redo dell'editor (locale, cap 50): ogni modifica emessa
// spinge la configurazione precedente; annulla la ripristina e la emette.
function jeHistoryCreate() { return { undo: [], redo: [] }; }
function jeHistoryPush(history, previous, next) {
  if (jeSameConfig(previous, next)) return history;
  history.undo.push(previous);
  if (history.undo.length > 50) history.undo.shift();
  history.redo = [];
  return history;
}
function jeHistoryUndo(history, current) {
  if (!history.undo.length) return null;
  const previous = history.undo.pop();
  history.redo.push(current);
  return previous;
}
function jeHistoryRedo(history, current) {
  if (!history.redo.length) return null;
  const next = history.redo.pop();
  history.undo.push(current);
  return next;
}

class HabixCardEditor extends JEBase {
  constructor() {
    super();
    if (this.attachShadow) this.attachShadow({ mode: "open" });
    this._config = {};
    this._history = jeHistoryCreate();
    this._status = "";
    this._pasteOpen = false;
  }
  setConfig(config) {
    const next = { ...(config || {}) };
    // Lovelace può richiamare setConfig con la config appena emessa da
    // noi: non ricostruire il form (perderebbe focus) né lo storico.
    if (this._rendered && jeSameConfig(next, this._config)) return;
    this._config = next;
    this._render();
  }
  set hass(hass) {
    this._hass = hass;
    const form = this.shadowRoot?.querySelector("ha-form");
    if (form) form.hass = hass;
  }
  _emitRaw(config) {
    this._config = config;
    this.dispatchEvent(new CustomEvent("config-changed", {
      detail: { config }, bubbles: true, composed: true,
    }));
  }
  _emit(data, { recordHistory = true } = {}) {
    const config = jeCleanConfig(this._schemaKey, { ...this._config, ...data });
    if (jeSameConfig(config, this._config)) return;
    if (recordHistory) jeHistoryPush(this._history, this._config, config);
    this._emitRaw(config);
    this._syncToolbar();
  }
  _applyExternal(config) {
    // Incolla/undo/redo: la config arriva già completa (chiavi complesse
    // incluse), va emessa com'è senza pulizia dei campi dell'editor.
    if (jeSameConfig(config, this._config)) return;
    jeHistoryPush(this._history, this._config, config);
    this._emitRaw({ ...config });
    this._render();
  }
  _undo() {
    const previous = jeHistoryUndo(this._history, this._config);
    if (!previous) return;
    this._status = "Modifica annullata.";
    this._emitRaw({ ...previous });
    this._render();
  }
  _redo() {
    const next = jeHistoryRedo(this._history, this._config);
    if (!next) return;
    this._status = "Modifica ripristinata.";
    this._emitRaw({ ...next });
    this._render();
  }
  async _copy() {
    const text = jeSerializeConfig(this._config);
    try {
      await navigator.clipboard.writeText(text);
      this._status = "Configurazione copiata (JSON completo).";
    } catch (e) {
      // Clipboard negata (permessi/contesto): mostra il JSON da copiare a mano.
      this._pasteOpen = true;
      this._pasteText = text;
      this._status = "Copia automatica non riuscita: copia il JSON qui sotto.";
    }
    this._render();
  }
  async _paste() {
    let text = "";
    try { text = await navigator.clipboard.readText(); } catch (e) { /* sotto */ }
    if (text && text.trim()) { this._applyPasted(text); return; }
    this._pasteOpen = true;
    this._status = "Incolla qui sotto il JSON della configurazione, poi Applica.";
    this._render();
  }
  _applyPasted(text) {
    const expected = this._expectedType || JE_SCHEMAS[this._schemaKey]?.cardType;
    const result = jeParsePastedConfig(text, expected);
    if (!result.ok) {
      this._status = "⚠️ " + result.error;
      this._pasteOpen = true;
      this._pasteText = text;
      this._render();
      return;
    }
    this._pasteOpen = false;
    this._status = "Configurazione incollata applicata (annulla per tornare indietro).";
    this._applyExternal(result.config);
  }
  _syncToolbar() {
    const root = this.shadowRoot;
    if (!root) return;
    const undo = root.querySelector("#jeUndo");
    const redo = root.querySelector("#jeRedo");
    if (undo) undo.disabled = !this._history.undo.length;
    if (redo) redo.disabled = !this._history.redo.length;
    const status = root.querySelector("#jeStatus");
    if (status) status.textContent = this._status || "";
  }
  _render() {
    if (!this.shadowRoot) return;
    this._rendered = true;
    const schema = JE_SCHEMAS[this._schemaKey];
    this.shadowRoot.innerHTML = `<style>
      :host{display:block;box-sizing:border-box}
      .note{border-left:3px solid #fbbf24;background:rgba(251,191,36,.10);
        border-radius:0 14px 14px 0;padding:10px 12px;margin:0 0 14px;
        font-size:13px;line-height:1.45;color:var(--primary-text-color,#f5f5f5)}
      .tools{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 8px}
      .tools button{border:0;cursor:pointer;border-radius:999px;
        padding:9px 14px;font:inherit;font-size:13px;font-weight:700;
        background:var(--secondary-background-color,#232527);
        color:var(--primary-text-color,#f5f5f5)}
      .tools button:active{transform:scale(.96)}
      .tools button:disabled{opacity:.4;cursor:default;transform:none}
      .tools button.primary{background:linear-gradient(120deg,#1f4e5f,#2f4f74 55%,#4b3f6e);color:#fff}
      .status{min-height:18px;font-size:13px;margin:0 2px 12px;
        color:var(--secondary-text-color,#a8adb3)}
      .paste{margin:0 0 14px}
      .paste textarea{width:100%;box-sizing:border-box;min-height:130px;
        border:1px solid var(--divider-color,rgba(255,255,255,.09));border-radius:12px;
        padding:11px 12px;font:12.5px ui-monospace,Menlo,Consolas,monospace;
        background:#141516;
        color:var(--primary-text-color,#f5f5f5);resize:vertical}
      .paste .row{display:flex;gap:8px;margin-top:8px}
      .paste .row button{border:0;cursor:pointer;border-radius:999px;
        padding:9px 16px;font:inherit;font-size:13px;font-weight:700;
        background:var(--secondary-background-color,#232527);
        color:var(--primary-text-color,#f5f5f5)}
      .paste .row button.primary{background:linear-gradient(120deg,#1f4e5f,#2f4f74 55%,#4b3f6e);color:#fff}
      .field{margin:0 0 12px}
      .field label{display:block;font-size:13px;font-weight:600;margin:0 0 5px;
        color:var(--primary-text-color,#f5f5f5)}
      .field input[type=text],.field input[type=number],.field select{
        width:100%;box-sizing:border-box;border:1px solid var(--divider-color,rgba(255,255,255,.09));
        border-radius:12px;padding:10px 12px;font:inherit;font-size:14px;
        background:#141516;
        color:var(--primary-text-color,#f5f5f5)}
      .field.check{display:flex;align-items:center;gap:10px}
      .field.check label{margin:0}
      .field.check input{width:20px;height:20px;accent-color:#2f5f73;flex:none}
      .paste textarea:focus,.field input:focus,.field select:focus{border-color:#4a7d8f;outline:none}
    </style>
    <div class="tools" role="toolbar" aria-label="Configurazione">
      <button type="button" id="jeUndo" ${this._history.undo.length ? "" : "disabled"}>↩️ Annulla modifica</button>
      <button type="button" id="jeRedo" ${this._history.redo.length ? "" : "disabled"}>↪️ Ripeti</button>
      <button type="button" id="jeCopy">📋 Copia configurazione</button>
      <button type="button" id="jePaste">📥 Incolla configurazione</button>
    </div>
    <p class="status" id="jeStatus" role="status">${jeEsc(this._status || "")}</p>
    ${this._pasteOpen ? `<div class="paste">
      <textarea id="jePasteText" aria-label="JSON configurazione"
        placeholder='{"type": "${jeEsc(this._expectedType || schema.cardType || "")}", ...}'>${jeEsc(this._pasteText || "")}</textarea>
      <div class="row">
        <button type="button" class="primary" id="jePasteApply">Applica incollato</button>
        <button type="button" id="jePasteClose">Chiudi</button>
      </div></div>` : ""}
    <p class="note">${jeEsc(schema.note)}</p><div id="form"></div>`;
    const q = s => this.shadowRoot.querySelector(s);
    q("#jeUndo").addEventListener("click", () => this._undo());
    q("#jeRedo").addEventListener("click", () => this._redo());
    q("#jeCopy").addEventListener("click", () => this._copy());
    q("#jePaste").addEventListener("click", () => this._paste());
    q("#jePasteApply")?.addEventListener("click", () =>
      this._applyPasted(q("#jePasteText").value));
    q("#jePasteClose")?.addEventListener("click", () => {
      this._pasteOpen = false; this._pasteText = ""; this._render();
    });
    this.onkeydown = ev => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "z") {
        ev.preventDefault();
        if (ev.shiftKey) this._redo(); else this._undo();
      }
    };
    const host = q("#form");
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

// Un editor per ogni tipo di card Habix (14): alarm e alarm-detail
// condividono lo schema (stessi campi), il type incollato resta validato
// contro la card in modifica tramite _expectedType.
const JE_EDITORS = {
  "habix-collapsible-card-editor": ["collapsible", "custom:habix-collapsible-card"],
  "habix-welcome-card-editor": ["welcome", "custom:habix-welcome-card"],
  "habix-room-card-editor": ["room", "custom:habix-room-card"],
  "habix-person-card-editor": ["person", "custom:habix-person-card"],
  "habix-title-card-editor": ["title", "custom:habix-title-card"],
  "habix-camera-card-editor": ["camera", "custom:habix-camera-card"],
  "habix-preset-chips-editor": ["preset", "custom:habix-preset-chips"],
  "habix-status-card-editor": ["status", "custom:habix-status-card"],
  "habix-chips-card-editor": ["chips", "custom:habix-chips-card"],
  "habix-tabs-card-editor": ["tabs", "custom:habix-tabs-card"],
  "habix-grid-card-editor": ["grid", "custom:habix-grid-card"],
  "habix-light-card-editor": ["light", "custom:habix-light-card"],
  "habix-alarm-card-editor": ["alarm", "custom:habix-alarm-card"],
  "habix-alarm-detail-card-editor": ["alarm", "custom:habix-alarm-detail-card"],
  "habix-cover-card-editor": ["cover", "custom:habix-cover-card"],
};
for (const [tag, [schemaKey, cardType]] of Object.entries({ ...JE_EDITORS })) {
  JE_EDITORS[tag.replace(/^habix-/, "jarvis-")] =
    [schemaKey, cardType.replace("custom:habix-", "custom:jarvis-")];
}
for (const [tag, [schemaKey, cardType]] of Object.entries(JE_EDITORS)) {
  class Editor extends HabixCardEditor {
    constructor() {
      super();
      this._schemaKey = schemaKey;
      this._expectedType = cardType;
    }
  }
  try {
    if (typeof customElements !== "undefined" && !customElements.get(tag))
      customElements.define(tag, Editor);
  } catch (e) { /* già registrato da un'altra copia del file */ }
}

// Esposto per i test fuori da HA (pulizia config, copia/incolla, undo).
globalThis.HabixCardEditors = globalThis.JarvisCardEditors = {
  schemas: JE_SCHEMAS, editors: JE_EDITORS, cleanConfig: jeCleanConfig,
  editorData: jeEditorData, serializeConfig: jeSerializeConfig,
  parsePastedConfig: jeParsePastedConfig, sameConfig: jeSameConfig,
  historyCreate: jeHistoryCreate, historyPush: jeHistoryPush,
  historyUndo: jeHistoryUndo, historyRedo: jeHistoryRedo,
};
