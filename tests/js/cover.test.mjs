// Test logica pura card tende fuori da HA.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const frontend = path.join(root, "custom_components/jarvis_cards/frontend");
globalThis.HTMLElement = class { attachShadow() { return {}; } };
globalThis.window = globalThis;
globalThis.customElements = { get: () => true, define: () => {} };
eval(readFileSync(path.join(frontend, "habix-generic-cards.js"), "utf8"));
const C = globalThis.HabixCoverCardHelpers;
const state = (value, position, features = 15) => ({
  state: value,
  attributes: { current_position: position, supported_features: features },
});

test("normalizza entities stringhe e oggetti", () => {
  assert.deepEqual(C.normalizeCovers({ entities: [
    "cover.a", { entity: "cover.b", name: "Camera", icon: "mdi:bed",
      cover_type: "shutter" },
    { entity_id: "cover.c", cover_type: "altro" }, null,
  ] }), [
    { entity: "cover.a" },
    { entity: "cover.b", name: "Camera", icon: "mdi:bed",
      cover_type: "shutter" },
    { entity: "cover.c", name: undefined, icon: undefined,
      cover_type: undefined },
  ]);
});

test("stati italiani e percentuali 0/65/100/movimento/unavailable", () => {
  assert.equal(C.coverLabel(state("closed", 0)), "Chiusa");
  assert.equal(C.coverLabel(state("open", 65)), "Aperta al 65%");
  assert.equal(C.coverLabel(state("open", 100)), "Aperta");
  assert.equal(C.coverLabel(state("opening", 40)), "In apertura");
  assert.equal(C.coverLabel(state("closing", 40)), "In chiusura");
  assert.equal(C.coverLabel(state("unavailable", null)), "Non disponibile");
  assert.equal(C.coverLabel(undefined), "Non disponibile");
});

test("supported_features e servizi cover corretti", () => {
  assert.equal(C.coverSupports(state("open", 50, 1), "open"), true);
  assert.equal(C.coverSupports(state("open", 50, 1), "close"), false);
  assert.equal(C.coverSupports(state("unavailable", 50, 15), "open"), false);
  assert.deepEqual(C.coverService("open", ["cover.a"]),
    { domain: "cover", service: "open_cover", data: { entity_id: "cover.a" } });
  assert.deepEqual(C.coverService("close", ["cover.a", "cover.b"]),
    { domain: "cover", service: "close_cover",
      data: { entity_id: ["cover.a", "cover.b"] } });
  assert.deepEqual(C.coverService("stop", ["cover.a"]),
    { domain: "cover", service: "stop_cover", data: { entity_id: "cover.a" } });
  assert.deepEqual(C.coverService("position", ["cover.a"], 65),
    { domain: "cover", service: "set_cover_position",
      data: { entity_id: "cover.a", position: 65 } });
});

test("illustrazione tenda da sole: ringhiera dietro, niente bracci", () => {
  const closed = C.coverArt(0, 0);
  const open = C.coverArt(100, 1);
  assert.match(closed, /M24 134h172/);
  assert.doesNotMatch(closed, /url\(#fabric0\)/);
  assert.match(open, /L14\.0 134\.0/);
  assert.ok(open.indexOf("M24 134h172") < open.indexOf("url(#fabric1)"));
  assert.doesNotMatch(open, /bracci|arm/i);
});

test("aggiornato usa last_changed reale", () => {
  assert.equal(C.coverUpdated({ last_changed: "2026-12-23T11:45:00.000Z" })
    .length, 5);
  assert.equal(C.coverUpdated({}), "—");
});

test("current_position assente non diventa 0%", () => {
  assert.equal(C.coverPosition(state("unavailable", null)), null);
  assert.equal(C.coverPosition({ state: "open", attributes: {} }), null);
});

test("tipo cover: esplicito, globale, device_class e default", () => {
  const shutterState = { state: "open",
    attributes: { device_class: "shutter" } };
  const blindState = { state: "open", attributes: { device_class: "blind" } };
  assert.equal(C.coverType({ cover_type: "awning" }, shutterState,
    { cover_type: "shutter" }), "awning");
  assert.equal(C.coverType({}, shutterState, { cover_type: "awning" }),
    "awning");
  assert.equal(C.coverType({}, shutterState, { cover_type: "auto" }),
    "shutter");
  assert.equal(C.coverType({}, blindState, {}), "shutter");
  assert.equal(C.coverType({}, state("open", 50), {}), "awning");
});

test("illustrazione tapparella 0/65/100", () => {
  const closed = C.coverArt(0, 10, "shutter");
  const partial = C.coverArt(65, 11, "shutter");
  const open = C.coverArt(100, 12, "shutter");
  assert.match(closed, /Tapparella aperta al 0%/);
  assert.match(closed, /M46 36h128v114\.0H46z/);
  assert.match(partial, /M46 36h128v41\.2H46z/);
  assert.doesNotMatch(open, /url\(#shutter12\)/);
  assert.match(open, /M48 29h124/);
});
